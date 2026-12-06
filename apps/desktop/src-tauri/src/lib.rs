mod apps;
mod icons;
mod screentime;
mod shield;
mod updater_fallback;

use serde::{Deserialize, Serialize};
use std::io::{Read, Write};
use std::net::TcpListener;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use sysinfo::{CpuRefreshKind, MemoryRefreshKind, Pid, ProcessesToUpdate, RefreshKind, System};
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

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct BrowserAuthCallbackPayload {
    pub state: String,
    pub id_token: String,
    pub email: Option<String>,
    pub display_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct NativeHealthCheck {
    pub engine: String,
    pub os: String,
    pub arch: String,
    pub ready: bool,
    pub app_version: String,
    pub os_version: String,
    pub total_memory_mb: u64,
    pub cpu_count: usize,
}

const LOOPBACK_CORS_PREFLIGHT_RESPONSE: &str = concat!(
    "HTTP/1.1 204 No Content\r\n",
    "Access-Control-Allow-Origin: *\r\n",
    "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n",
    "Access-Control-Allow-Headers: Content-Type\r\n",
    "Access-Control-Allow-Private-Network: true\r\n",
    "Connection: close\r\n\r\n"
);

fn compute_remaining_seconds(duration_sec: u64, elapsed_sec: u64) -> (u64, bool) {
    if elapsed_sec >= duration_sec {
        (0, true)
    } else {
        (duration_sec - elapsed_sec, false)
    }
}

#[cfg_attr(not(test), allow(dead_code))]
fn compute_completion_percent(duration_sec: u64, remaining_sec: u64) -> u8 {
    if duration_sec == 0 {
        return 100;
    }
    let clamped_remaining = remaining_sec.min(duration_sec);
    let elapsed = duration_sec - clamped_remaining;
    ((elapsed.saturating_mul(100)) / duration_sec).min(100) as u8
}

fn compute_state_remaining(state: &ParryRuntimeState) -> Option<u64> {
    if let Ok(mut guard) = state.monotonic_deadline.lock() {
        if let Some((start, duration_sec)) = *guard {
            let (remaining, expired) =
                compute_remaining_seconds(duration_sec, start.elapsed().as_secs());
            if expired {
                *guard = None;
                state.deep_focus_locked.store(false, Ordering::SeqCst);
                return Some(0);
            }
            return Some(remaining);
        }
    }
    None
}

fn check_monotonic_expired(state: &ParryRuntimeState) -> bool {
    if let Ok(mut guard) = state.monotonic_deadline.lock() {
        if let Some((start, duration_sec)) = *guard {
            let (_, expired) = compute_remaining_seconds(duration_sec, start.elapsed().as_secs());
            if expired {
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

fn read_http_request(stream: &mut std::net::TcpStream) -> String {
    let mut raw = Vec::with_capacity(4096);
    let mut chunk = [0u8; 4096];
    let mut expected_total: Option<usize> = None;

    while raw.len() < 65_536 {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(n) => {
                raw.extend_from_slice(&chunk[..n]);
                if expected_total.is_none() {
                    if let Some(header_end) = raw.windows(4).position(|w| w == b"\r\n\r\n") {
                        let body_start = header_end + 4;
                        let headers_str = String::from_utf8_lossy(&raw[..header_end]);
                        let content_len = headers_str
                            .lines()
                            .find_map(|line| {
                                let (k, v) = line.split_once(':')?;
                                if k.trim().eq_ignore_ascii_case("content-length") {
                                    v.trim().parse::<usize>().ok()
                                } else {
                                    None
                                }
                            })
                            .unwrap_or(0);
                        expected_total = Some(body_start + content_len);
                    }
                }
                if let Some(total) = expected_total {
                    if raw.len() >= total {
                        break;
                    }
                }
            }
            Err(_) => break,
        }
    }

    String::from_utf8_lossy(&raw).to_string()
}

fn parse_browser_auth_callback(req: &str) -> Option<BrowserAuthCallbackPayload> {
    // Try JSON POST body first
    if let Some((_, body)) = req.split_once("\r\n\r\n") {
        let trimmed = body.trim();
        if trimmed.starts_with('{') {
            if let Ok(parsed) = serde_json::from_str::<BrowserAuthCallbackPayload>(trimmed) {
                return Some(parsed);
            }
        }
    }

    // Fallback to GET query params (/auth/callback?state=...&idToken=...)
    if let Some(first_line) = req.lines().next() {
        let parts: Vec<&str> = first_line.split_whitespace().collect();
        if parts.len() >= 2 {
            if let Some((_, q)) = parts[1].split_once('?') {
                let params = parse_query_params(q);
                if let (Some(st), Some(tok)) = (params.get("state"), params.get("idToken")) {
                    return Some(BrowserAuthCallbackPayload {
                        state: st.clone(),
                        id_token: tok.clone(),
                        email: params.get("email").cloned(),
                        display_name: params.get("displayName").cloned(),
                    });
                }
            }
        }
    }

    None
}

fn verify_browser_auth_callback(
    payload: &BrowserAuthCallbackPayload,
    expected_nonce: &str,
) -> bool {
    !expected_nonce.is_empty() && payload.state == expected_nonce && !payload.id_token.is_empty()
}

#[tauri::command]
fn start_monotonic_session(state: State<'_, ParryRuntimeState>, duration_sec: u64) {
    if let Ok(mut guard) = state.monotonic_deadline.lock() {
        *guard = Some((Instant::now(), duration_sec));
    }
}

#[tauri::command]
fn get_monotonic_remaining(state: State<'_, ParryRuntimeState>) -> Option<u64> {
    compute_state_remaining(state.inner())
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
                    let req = read_http_request(&mut stream);

                    if req.starts_with("OPTIONS ") {
                        let _ = stream.write_all(LOOPBACK_CORS_PREFLIGHT_RESPONSE.as_bytes());
                        let _ = stream.flush();
                        continue;
                    }

                    if let Some(cb) = parse_browser_auth_callback(&req) {
                        if verify_browser_auth_callback(&cb, &expected_nonce) {
                            let _ = app_clone.emit("parry://auth-callback", &cb);
                            if let Some(main_win) = app_clone.get_webview_window("main") {
                                let _ = main_win.unminimize();
                                let _ = main_win.show();
                                let _ = main_win.set_focus();
                            }
                            let body = r#"{"ok":true}"#;
                            let resp = format!(
                                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Private-Network: true\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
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
                        "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Private-Network: true\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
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

#[tauri::command]
fn set_launch_at_startup(app: AppHandle, enabled: bool) -> Result<bool, String> {
    use tauri_plugin_autostart::ManagerExt;
    let launcher = app.autolaunch();
    if enabled {
        let _ = launcher.enable();
    } else {
        let _ = launcher.disable();
    }
    Ok(launcher.is_enabled().unwrap_or(enabled))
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
fn native_health_check() -> NativeHealthCheck {
    let sys = System::new_with_specifics(
        RefreshKind::nothing()
            .with_memory(MemoryRefreshKind::nothing().with_ram())
            .with_cpu(CpuRefreshKind::nothing()),
    );
    NativeHealthCheck {
        engine: "tauri-v2-win32".to_string(),
        os: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        ready: true,
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        os_version: System::long_os_version().unwrap_or_else(|| std::env::consts::OS.to_string()),
        total_memory_mb: sys.total_memory() / (1024 * 1024),
        cpu_count: sys.cpus().len(),
    }
}

#[tauri::command]
fn trigger_emergency_override(
    app: AppHandle,
    runtime: State<'_, ParryRuntimeState>,
    shield_state: State<'_, shield::ShieldState>,
) {
    if let Ok(mut guard) = runtime.monotonic_deadline.lock() {
        *guard = None;
    }
    runtime.deep_focus_locked.store(false, Ordering::SeqCst);
    if let Ok(mut guard) = shield_state.config.lock() {
        guard.active = false;
        guard.paused = true;
    }
    if let Some(shield_win) = app.get_webview_window("shield") {
        let _ = shield_win.hide();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.set_always_on_top(false);
        let _ = main_win.unminimize();
        let _ = main_win.show();
        let _ = main_win.set_focus();
    }
    let _ = app.emit("parry://emergency-override", true);
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineDiagnostics {
    pub platform: String,
    pub arch: String,
    pub app_version: String,
    pub native_ready: bool,
    pub shield_enforcing: bool,
    pub shield_snoozed: bool,
    pub deep_focus_locked: bool,
    pub blocked_apps_count: usize,
    pub blocked_keywords_count: usize,
    pub always_allowed_count: usize,
    pub schedules_enabled_count: usize,
    pub today_screen_time_sec: u64,
    pub today_pickups: u32,
    pub last_interception_app: Option<String>,
    pub last_interception_at: Option<String>,
}

#[tauri::command]
fn get_engine_diagnostics(
    runtime: State<'_, ParryRuntimeState>,
    shield_state: State<'_, shield::ShieldState>,
    screen_time: State<'_, screentime::ScreenTimeState>,
) -> EngineDiagnostics {
    let shield_snoozed = shield_state.is_snoozed();
    let shield_enforcing = shield_state.is_session_actively_enforcing();
    let cfg = shield_state
        .config
        .lock()
        .map(|g| g.clone())
        .unwrap_or_default();
    let last_hit = shield_state
        .latest_interception
        .lock()
        .ok()
        .and_then(|g| g.clone());

    let today_key = chrono::Local::now().format("%Y-%m-%d").to_string();
    let (today_screen_time_sec, today_pickups) = screen_time
        .store
        .lock()
        .ok()
        .and_then(|store| {
            store.days.get(&today_key).map(|d| {
                let total: u64 = d.app_seconds.values().sum();
                (total, d.pickups)
            })
        })
        .unwrap_or((0, 0));

    EngineDiagnostics {
        platform: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
        app_version: env!("CARGO_PKG_VERSION").to_string(),
        native_ready: cfg!(target_os = "windows"),
        shield_enforcing,
        shield_snoozed,
        deep_focus_locked: runtime.deep_focus_locked.load(Ordering::SeqCst),
        blocked_apps_count: cfg.blocked_exes.len(),
        blocked_keywords_count: cfg.blocked_title_keywords.len(),
        always_allowed_count: cfg.always_allowed_exes.len(),
        schedules_enabled_count: cfg.schedules.iter().filter(|s| s.enabled).count(),
        today_screen_time_sec,
        today_pickups,
        last_interception_app: last_hit.as_ref().map(|h| h.app_name.clone()),
        last_interception_at: last_hit.as_ref().map(|h| h.timestamp.clone()),
    }
}

#[tauri::command]
fn prepare_for_update_restart(
    runtime: State<'_, ParryRuntimeState>,
    shield_state: State<'_, shield::ShieldState>,
    screen_time: State<'_, screentime::ScreenTimeState>,
) {
    runtime.deep_focus_locked.store(false, Ordering::SeqCst);
    if let Ok(mut guard) = shield_state.config.lock() {
        guard.active = false;
        guard.paused = true;
    }
    screen_time.flush();
}

pub fn run() {
    let runtime_state = ParryRuntimeState {
        deep_focus_locked: AtomicBool::new(false),
        tray: Mutex::new(None),
        monotonic_deadline: Mutex::new(None),
        pending_auth_state: Mutex::new(None),
    };
    let shield_state = shield::ShieldState::default();
    let screen_time_state = screentime::ScreenTimeState::load_default();

    tauri::Builder::default()
        .manage(runtime_state)
        .manage(shield_state.clone())
        .manage(screen_time_state.clone())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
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
                    let st = window.state::<screentime::ScreenTimeState>();
                    st.flush();
                    let state = window.state::<ParryRuntimeState>();
                    let expired = check_monotonic_expired(&state);
                    if !expired && state.deep_focus_locked.load(Ordering::SeqCst) {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
            }
        })
        .setup(move |app| {
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyP);
            let _ = app.global_shortcut().register(shortcut);

            // Start 400ms AV-safe continuous app blocking loop & 2s idle-aware Screen Time engine
            shield::spawn_enforcement_loop(app.handle().clone(), shield_state.clone());
            screentime::spawn_tracker_loop(screen_time_state.clone(), shield_state.clone());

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
                                let cb = BrowserAuthCallbackPayload {
                                    state: st.clone(),
                                    id_token: tok.clone(),
                                    email: params.get("email").cloned(),
                                    display_name: params.get("displayName").cloned(),
                                };
                                if let Some(expected_nonce) = expected.as_deref() {
                                    if verify_browser_auth_callback(&cb, expected_nonce) {
                                        let _ = handle_for_dl.emit("parry://auth-callback", &cb);
                                        let _ = attach_workspace(handle_for_dl.clone());
                                    }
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
                        let st = app.state::<screentime::ScreenTimeState>();
                        st.flush();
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
            apps::discover_user_apps,
            shield::configure_shield_enforcement,
            shield::dismiss_shield_overlay,
            shield::snooze_shield_enforcement,
            shield::get_latest_interception,
            shield::test_shield_interception,
            get_engine_diagnostics,
            trigger_emergency_override,
            prepare_for_update_restart,
            updater_fallback::download_and_install_update,
            screentime::get_screen_time_summary,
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
        .build(tauri::generate_context!())
        .expect("error while building PARRY desktop")
        .run(|app_handle, event| {
            if let tauri::RunEvent::Exit = event {
                let st = app_handle.state::<screentime::ScreenTimeState>();
                st.flush();
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn oauth_query_parsing_and_state_verification() {
        let get_req = concat!(
            "GET /auth/callback?state=parry_abc123&idToken=eyJ.tok%2B1%3D&email=alex%40example.com&displayName=Alex+Taylor HTTP/1.1\r\n",
            "Host: 127.0.0.1:43210\r\n",
            "\r\n"
        );
        let parsed = parse_browser_auth_callback(get_req).expect("should parse GET auth callback");
        assert_eq!(parsed.state, "parry_abc123");
        assert_eq!(parsed.id_token, "eyJ.tok+1=");
        assert_eq!(parsed.email.as_deref(), Some("alex@example.com"));
        assert_eq!(parsed.display_name.as_deref(), Some("Alex Taylor"));
        assert!(verify_browser_auth_callback(&parsed, "parry_abc123"));
        assert!(!verify_browser_auth_callback(&parsed, "parry_wrong"));
        assert!(!verify_browser_auth_callback(&parsed, ""));

        let post_req = concat!(
            "POST /auth/callback HTTP/1.1\r\n",
            "Host: 127.0.0.1:43210\r\n",
            "Content-Type: application/json\r\n",
            "Content-Length: 92\r\n",
            "\r\n",
            r#"{"state":"parry_xyz","idToken":"jwt_token","email":"sam@example.com","displayName":"Sam"}"#
        );
        let post_parsed = parse_browser_auth_callback(post_req).expect("should parse POST JSON callback");
        assert_eq!(post_parsed.state, "parry_xyz");
        assert_eq!(post_parsed.id_token, "jwt_token");
        assert!(verify_browser_auth_callback(&post_parsed, "parry_xyz"));

        let empty_token = BrowserAuthCallbackPayload {
            state: "parry_xyz".to_string(),
            id_token: String::new(),
            email: None,
            display_name: None,
        };
        assert!(!verify_browser_auth_callback(&empty_token, "parry_xyz"));
    }

    #[test]
    fn loopback_cors_preflight_allows_private_network() {
        assert!(LOOPBACK_CORS_PREFLIGHT_RESPONSE.starts_with("HTTP/1.1 204 No Content\r\n"));
        assert!(LOOPBACK_CORS_PREFLIGHT_RESPONSE.contains("Access-Control-Allow-Origin: *\r\n"));
        assert!(LOOPBACK_CORS_PREFLIGHT_RESPONSE
            .contains("Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"));
        assert!(LOOPBACK_CORS_PREFLIGHT_RESPONSE
            .contains("Access-Control-Allow-Headers: Content-Type\r\n"));
        assert!(LOOPBACK_CORS_PREFLIGHT_RESPONSE
            .contains("Access-Control-Allow-Private-Network: true\r\n"));
    }

    #[test]
    fn session_countdown_and_completion_calculations() {
        assert_eq!(compute_remaining_seconds(1500, 0), (1500, false));
        assert_eq!(compute_remaining_seconds(1500, 300), (1200, false));
        assert_eq!(compute_remaining_seconds(1500, 1500), (0, true));
        assert_eq!(compute_remaining_seconds(1500, 1900), (0, true));
        assert_eq!(compute_remaining_seconds(0, 0), (0, true));

        assert_eq!(compute_completion_percent(1500, 1500), 0);
        assert_eq!(compute_completion_percent(1500, 750), 50);
        assert_eq!(compute_completion_percent(1500, 0), 100);
        assert_eq!(compute_completion_percent(1000, 2000), 0);
        assert_eq!(compute_completion_percent(0, 0), 100);

        let expired_state = ParryRuntimeState {
            deep_focus_locked: AtomicBool::new(true),
            tray: Mutex::new(None),
            monotonic_deadline: Mutex::new(Some((Instant::now() - Duration::from_secs(10), 5))),
            pending_auth_state: Mutex::new(None),
        };
        assert_eq!(compute_state_remaining(&expired_state), Some(0));
        assert!(!expired_state.deep_focus_locked.load(Ordering::SeqCst));
        assert!(expired_state.monotonic_deadline.lock().unwrap().is_none());

        let active_state = ParryRuntimeState {
            deep_focus_locked: AtomicBool::new(true),
            tray: Mutex::new(None),
            monotonic_deadline: Mutex::new(Some((Instant::now(), 1800))),
            pending_auth_state: Mutex::new(None),
        };
        let rem = compute_state_remaining(&active_state).expect("active session should have remaining time");
        assert!(rem > 1790 && rem <= 1800);
        assert!(active_state.deep_focus_locked.load(Ordering::SeqCst));
        assert!(!check_monotonic_expired(&active_state));
    }

    #[test]
    fn native_health_check_serializes_expected_camel_case_fields() {
        let health = native_health_check();
        assert!(health.ready);
        assert_eq!(health.engine, "tauri-v2-win32");
        assert_eq!(health.app_version, env!("CARGO_PKG_VERSION"));
        assert!(!health.os_version.is_empty());
        assert!(health.cpu_count > 0);
        assert!(health.total_memory_mb > 0);

        let json = serde_json::to_value(&health).expect("should serialize NativeHealthCheck");
        let obj = json.as_object().expect("serialized JSON should be an object");
        assert_eq!(obj.get("ready").and_then(|v| v.as_bool()), Some(true));
        assert_eq!(
            obj.get("appVersion").and_then(|v| v.as_str()),
            Some(env!("CARGO_PKG_VERSION"))
        );
        assert!(obj.get("osVersion").and_then(|v| v.as_str()).is_some());
        assert_eq!(
            obj.get("cpuCount").and_then(|v| v.as_u64()),
            Some(health.cpu_count as u64)
        );
        assert_eq!(
            obj.get("totalMemoryMb").and_then(|v| v.as_u64()),
            Some(health.total_memory_mb)
        );
        assert_eq!(obj.get("engine").and_then(|v| v.as_str()), Some("tauri-v2-win32"));
        assert!(!obj.contains_key("app_version"));
        assert!(!obj.contains_key("total_memory_mb"));
        assert!(!obj.contains_key("cpu_count"));

        let round_trip: NativeHealthCheck =
            serde_json::from_value(json).expect("should deserialize NativeHealthCheck");
        assert_eq!(round_trip, health);
    }
}
