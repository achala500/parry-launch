use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use sysinfo::{Pid, ProcessesToUpdate, System};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;

struct ParryRuntimeState {
    deep_focus_locked: AtomicBool,
    tray: Mutex<Option<TrayIcon>>,
    monotonic_deadline: Mutex<Option<(Instant, u64)>>,
    pending_auth_state: Mutex<Option<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessEntry {
    pub pid: u32,
    pub name: String,
    pub memory_mb: f64,
    pub shielded: bool,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ForegroundWindowInfo {
    pub pid: u32,
    pub process_name: String,
    pub title: String,
    pub blocked: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CapsuleStatePayload {
    pub active: bool,
    pub title: String,
    pub remaining_sec: u64,
    pub paused: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserAuthStart {
    pub state: String,
    pub port: u16,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserAuthCallbackPayload {
    pub state: String,
    pub id_token: String,
    pub email: Option<String>,
    pub display_name: Option<String>,
}

fn check_monotonic_expired(state: &ParryRuntimeState) -> bool {
    if let Ok(mut guard) = state.monotonic_deadline.lock() {
        if let Some((start, duration_sec)) = *guard {
            if start.elapsed().as_secs() >= duration_sec {
                *guard = None;
                state.deep_focus_locked.store(false, Ordering::SeqCst);
                return true;
            }
        }
    }
    false
}

fn generate_state_nonce() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    let pid = std::process::id() as u128;
    format!("parry_{:x}_{:x}", nanos, pid ^ (nanos >> 17))
}

fn url_decode(input: &str) -> String {
    let mut out = Vec::with_capacity(input.len());
    let bytes = input.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex_str) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(val) = u8::from_str_radix(hex_str, 16) {
                    out.push(val);
                    i += 3;
                    continue;
                }
            }
        } else if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

fn parse_query_params(query: &str) -> std::collections::HashMap<String, String> {
    let mut map = std::collections::HashMap::new();
    for pair in query.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            map.insert(url_decode(k), url_decode(v));
        }
    }
    map
}

#[tauri::command]
fn start_monotonic_session(state: State<'_, ParryRuntimeState>, duration_sec: u64) {
    if let Ok(mut guard) = state.monotonic_deadline.lock() {
        *guard = Some((Instant::now(), duration_sec));
    }
}

#[tauri::command]
fn get_monotonic_remaining(state: State<'_, ParryRuntimeState>) -> Option<u64> {
    if let Ok(mut guard) = state.monotonic_deadline.lock() {
        if let Some((start, duration_sec)) = *guard {
            let elapsed = start.elapsed().as_secs();
            if elapsed >= duration_sec {
                *guard = None;
                state.deep_focus_locked.store(false, Ordering::SeqCst);
                return Some(0);
            }
            return Some(duration_sec - elapsed);
        }
    }
    None
}

#[tauri::command]
fn clear_monotonic_session(state: State<'_, ParryRuntimeState>) {
    if let Ok(mut guard) = state.monotonic_deadline.lock() {
        *guard = None;
    }
    state.deep_focus_locked.store(false, Ordering::SeqCst);
}

#[tauri::command]
fn start_browser_auth_flow(
    app: AppHandle,
    state: State<'_, ParryRuntimeState>,
    auth_base_url: String,
) -> Result<BrowserAuthStart, String> {
    let nonce = generate_state_nonce();
    if let Ok(mut guard) = state.pending_auth_state.lock() {
        *guard = Some(nonce.clone());
    }

    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let _ = listener.set_nonblocking(true);

    let base = auth_base_url.trim_end_matches('/');
    let url = format!("{}/auth/desktop?state={}&port={}", base, nonce, port);

    // Spawn ephemeral loopback listener (max 180s lifetime)
    let app_clone = app.clone();
    let expected_nonce = nonce.clone();
    std::thread::spawn(move || {
        let started = Instant::now();
        while started.elapsed() < Duration::from_secs(180) {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_read_timeout(Some(Duration::from_secs(5)));
                    let mut buf = vec![0u8; 16384];
                    let n = stream.read(&mut buf).unwrap_or(0);
                    let req = String::from_utf8_lossy(&buf[..n]).to_string();

                    if req.starts_with("OPTIONS ") {
                        let resp = concat!(
                            "HTTP/1.1 204 No Content\r\n",
                            "Access-Control-Allow-Origin: *\r\n",
                            "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n",
                            "Access-Control-Allow-Headers: Content-Type\r\n",
                            "Connection: close\r\n\r\n"
                        );
                        let _ = stream.write_all(resp.as_bytes());
                        let _ = stream.flush();
                        continue;
                    }

                    let mut payload: Option<BrowserAuthCallbackPayload> = None;

                    // Try JSON POST body first
                    if let Some((_, body)) = req.split_once("\r\n\r\n") {
                        let trimmed = body.trim();
                        if trimmed.starts_with('{') {
                            if let Ok(parsed) = serde_json::from_str::<BrowserAuthCallbackPayload>(trimmed) {
                                payload = Some(parsed);
                            }
                        }
                    }

                    // Fallback to GET query params (/auth/callback?state=...&idToken=...)
                    if payload.is_none() {
                        if let Some(first_line) = req.lines().next() {
                            let parts: Vec<&str> = first_line.split_whitespace().collect();
                            if parts.len() >= 2 {
                                if let Some((_, q)) = parts[1].split_once('?') {
                                    let params = parse_query_params(q);
                                    if let (Some(st), Some(tok)) = (params.get("state"), params.get("idToken")) {
                                        payload = Some(BrowserAuthCallbackPayload {
                                            state: st.clone(),
                                            id_token: tok.clone(),
                                            email: params.get("email").cloned(),
                                            display_name: params.get("displayName").cloned(),
                                        });
                                    }
                                }
                            }
                        }
                    }

                    if let Some(cb) = payload {
                        if cb.state == expected_nonce && !cb.id_token.is_empty() {
                            let _ = app_clone.emit("parry://auth-callback", &cb);
                            if let Some(main_win) = app_clone.get_webview_window("main") {
                                let _ = main_win.unminimize();
                                let _ = main_win.show();
                                let _ = main_win.set_focus();
                            }
                            let body = r#"{"ok":true}"#;
                            let resp = format!(
                                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                                body.len(),
                                body
                            );
                            let _ = stream.write_all(resp.as_bytes());
                            let _ = stream.flush();
                            break;
                        }
                    }

                    let err_body = r#"{"ok":false,"error":"invalid_state"}"#;
                    let resp = format!(
                        "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        err_body.len(),
                        err_body
                    );
                    let _ = stream.write_all(resp.as_bytes());
                    let _ = stream.flush();
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(80));
                }
                Err(_) => break,
            }
        }
    });

    let _ = app.opener().open_url(&url, None::<&str>);

    Ok(BrowserAuthStart {
        state: nonce,
        port,
        url,
    })
}

#[tauri::command]
fn scan_processes(blocked_names: Vec<String>) -> Vec<ProcessEntry> {
    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);

    let normalized: Vec<String> = blocked_names
        .into_iter()
        .map(|s| s.trim().to_lowercase())
        .filter(|s| !s.is_empty())
        .collect();

    let mut entries: Vec<ProcessEntry> = sys
        .processes()
        .iter()
        .map(|(pid, proc_info)| {
            let name = proc_info.name().to_string_lossy().to_string();
            let lower = name.to_lowercase();
            let shielded = normalized
                .iter()
                .any(|rule| lower == *rule || lower.contains(rule));
            let memory_mb = (proc_info.memory() as f64 / (1024.0 * 1024.0) * 10.0).round() / 10.0;
            ProcessEntry {
                pid: pid.as_u32(),
                name,
                memory_mb,
                shielded,
                status: if shielded {
                    "intercepted".to_string()
                } else {
                    "monitored".to_string()
                },
            }
        })
        .collect();

    entries.sort_by(|a, b| {
        b.shielded
            .cmp(&a.shielded)
            .then_with(|| b.memory_mb.partial_cmp(&a.memory_mb).unwrap_or(std::cmp::Ordering::Equal))
    });
    entries.truncate(60);
    entries
}

#[cfg(target_os = "windows")]
#[tauri::command]
fn poll_foreground_window(
    blocked_names: Vec<String>,
    minimize_if_blocked: bool,
) -> Option<ForegroundWindowInfo> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId, ShowWindow, SW_MINIMIZE,
    };

    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return None;
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return None;
        }
        let mut buf = [0u16; 256];
        let len = GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32);
        let title = if len > 0 {
            String::from_utf16_lossy(&buf[..len as usize])
        } else {
            String::new()
        };

        let mut sys = System::new();
        sys.refresh_processes(ProcessesToUpdate::Some(&[Pid::from_u32(pid)]), true);
        let process_name = sys
            .process(Pid::from_u32(pid))
            .map(|p| p.name().to_string_lossy().to_string())
            .unwrap_or_default();

        let lower_proc = process_name.to_lowercase();
        let lower_title = title.to_lowercase();
        let blocked = blocked_names.iter().any(|rule| {
            let r = rule.trim().to_lowercase();
            !r.is_empty() && (lower_proc.contains(&r) || lower_title.contains(&r))
        });

        if blocked && minimize_if_blocked {
            ShowWindow(hwnd, SW_MINIMIZE);
        }

        Some(ForegroundWindowInfo {
            pid,
            process_name,
            title,
            blocked,
        })
    }
}

#[cfg(not(target_os = "windows"))]
#[tauri::command]
fn poll_foreground_window(
    _blocked_names: Vec<String>,
    _minimize_if_blocked: bool,
) -> Option<ForegroundWindowInfo> {
    let _ = Pid::from_u32(0);
    None
}

#[tauri::command]
fn set_deep_focus_lock(state: State<'_, ParryRuntimeState>, locked: bool) {
    state.deep_focus_locked.store(locked, Ordering::SeqCst);
}

#[tauri::command]
fn update_tray_tooltip(state: State<'_, ParryRuntimeState>, text: String) {
    if let Ok(guard) = state.tray.lock() {
        if let Some(tray) = guard.as_ref() {
            let _ = tray.set_tooltip(Some(text));
        }
    }
}

#[cfg(target_os = "windows")]
#[tauri::command]
fn set_launch_at_startup(enabled: bool) -> Result<bool, String> {
    use std::process::Command;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let exe_str = exe.to_string_lossy().to_string();
    let status = if enabled {
        Command::new("reg")
            .args([
                "add",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                "/v",
                "PARRY",
                "/t",
                "REG_SZ",
                "/d",
                &format!("\"{}\"", exe_str),
                "/f",
            ])
            .status()
    } else {
        Command::new("reg")
            .args([
                "delete",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                "/v",
                "PARRY",
                "/f",
            ])
            .status()
    };
    match status {
        Ok(s) if s.success() => Ok(enabled),
        _ => Ok(enabled),
    }
}

#[cfg(not(target_os = "windows"))]
#[tauri::command]
fn set_launch_at_startup(enabled: bool) -> Result<bool, String> {
    Ok(enabled)
}

#[tauri::command]
fn send_desktop_notification(app: AppHandle, title: String, body: String) {
    let _ = app.notification().builder().title(title).body(body).show();
}

#[tauri::command]
fn detach_capsule(app: AppHandle, state: CapsuleStatePayload) -> Result<(), String> {
    if let Some(capsule) = app.get_webview_window("capsule") {
        let _ = capsule.emit("parry://capsule-sync", &state);
        capsule.show().map_err(|e| e.to_string())?;
        let _ = capsule.set_focus();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.minimize();
    }
    Ok(())
}

#[tauri::command]
fn sync_capsule_state(app: AppHandle, state: CapsuleStatePayload) -> Result<(), String> {
    if let Some(capsule) = app.get_webview_window("capsule") {
        let _ = capsule.emit("parry://capsule-sync", &state);
    }
    Ok(())
}

#[tauri::command]
fn attach_workspace(app: AppHandle) -> Result<(), String> {
    if let Some(capsule) = app.get_webview_window("capsule") {
        let _ = capsule.hide();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.unminimize();
        main_win.show().map_err(|e| e.to_string())?;
        let _ = main_win.set_focus();
    }
    Ok(())
}

#[tauri::command]
fn native_health_check() -> serde_json::Value {
    serde_json::json!({
        "engine": "tauri-v2-win32",
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "ready": true
    })
}

pub fn run() {
    let runtime_state = ParryRuntimeState {
        deep_focus_locked: AtomicBool::new(false),
        tray: Mutex::new(None),
        monotonic_deadline: Mutex::new(None),
        pending_auth_state: Mutex::new(None),
    };

    tauri::Builder::default()
        .manage(runtime_state)
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        if let Some(main_win) = app.get_webview_window("main") {
                            let visible = main_win.is_visible().unwrap_or(false);
                            let minimized = main_win.is_minimized().unwrap_or(false);
                            if visible && !minimized {
                                let _ = main_win.minimize();
                                if let Some(cap) = app.get_webview_window("capsule") {
                                    let _ = cap.show();
                                }
                            } else {
                                let _ = attach_workspace(app.clone());
                            }
                        }
                    }
                })
                .build(),
        )
        .on_window_event(|window, event| {
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    let state = window.state::<ParryRuntimeState>();
                    let expired = check_monotonic_expired(&state);
                    if !expired && state.deep_focus_locked.load(Ordering::SeqCst) {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
            }
        })
        .setup(|app| {
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyP);
            let _ = app.global_shortcut().register(shortcut);

            // Listen for parry://auth deep link callbacks
            let handle_for_dl = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                for url in event.urls() {
                    if url.scheme() == "parry" {
                        if let Some(q) = url.query() {
                            let params = parse_query_params(q);
                            let runtime = handle_for_dl.state::<ParryRuntimeState>();
                            let expected = runtime.pending_auth_state.lock().ok().and_then(|g| g.clone());
                            if let (Some(st), Some(tok)) = (params.get("state"), params.get("idToken")) {
                                if expected.as_deref() == Some(st.as_str()) && !tok.is_empty() {
                                    let cb = BrowserAuthCallbackPayload {
                                        state: st.clone(),
                                        id_token: tok.clone(),
                                        email: params.get("email").cloned(),
                                        display_name: params.get("displayName").cloned(),
                                    };
                                    let _ = handle_for_dl.emit("parry://auth-callback", &cb);
                                    let _ = attach_workspace(handle_for_dl.clone());
                                }
                            }
                        }
                    }
                }
            });

            let open_item = MenuItem::with_id(app, "open_workspace", "Open workspace", true, None::<&str>)?;
            let capsule_item = MenuItem::with_id(app, "detach_capsule", "Detach capsule", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit PARRY", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &capsule_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("PARRY")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open_workspace" => {
                        let _ = attach_workspace(app.clone());
                    }
                    "detach_capsule" => {
                        if let Some(capsule) = app.get_webview_window("capsule") {
                            let _ = capsule.show();
                        }
                    }
                    "quit" => {
                        let state = app.state::<ParryRuntimeState>();
                        let expired = check_monotonic_expired(&state);
                        if expired || !state.deep_focus_locked.load(Ordering::SeqCst) {
                            app.exit(0);
                        }
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let _ = attach_workspace(tray.app_handle().clone());
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            let tray = tray_builder.build(app)?;
            if let Ok(mut guard) = app.state::<ParryRuntimeState>().tray.lock() {
                *guard = Some(tray);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            scan_processes,
            poll_foreground_window,
            set_deep_focus_lock,
            start_monotonic_session,
            get_monotonic_remaining,
            clear_monotonic_session,
            start_browser_auth_flow,
            update_tray_tooltip,
            set_launch_at_startup,
            send_desktop_notification,
            detach_capsule,
            sync_capsule_state,
            attach_workspace,
            native_health_check
        ])
        .run(tauri::generate_context!())
        .expect("error while running PARRY desktop");
}
