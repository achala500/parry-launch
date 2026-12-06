use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use sysinfo::{Pid, ProcessesToUpdate, System};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};
use tauri_plugin_notification::NotificationExt;

struct ParryRuntimeState {
    deep_focus_locked: AtomicBool,
    tray: Mutex<Option<TrayIcon>>,
    monotonic_deadline: Mutex<Option<(std::time::Instant, u64)>>,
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

fn remaining_monotonic_secs(state: &ParryRuntimeState) -> Option<u64> {
    let guard = state
        .monotonic_deadline
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    let (started_at, duration_sec) = (*guard)?;
    let elapsed = started_at.elapsed().as_secs();
    let remaining = duration_sec.saturating_sub(elapsed);
    if remaining == 0 {
        state.deep_focus_locked.store(false, Ordering::SeqCst);
    }
    Some(remaining)
}

#[tauri::command]
fn start_monotonic_session(state: State<'_, ParryRuntimeState>, duration_sec: u64) {
    let mut guard = state
        .monotonic_deadline
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    *guard = Some((std::time::Instant::now(), duration_sec));
}

#[tauri::command]
fn get_monotonic_remaining(state: State<'_, ParryRuntimeState>) -> Option<u64> {
    remaining_monotonic_secs(&state)
}

#[tauri::command]
fn clear_monotonic_session(state: State<'_, ParryRuntimeState>) {
    let mut guard = state
        .monotonic_deadline
        .lock()
        .unwrap_or_else(|e| e.into_inner());
    *guard = None;
    state.deep_focus_locked.store(false, Ordering::SeqCst);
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
    };

    tauri::Builder::default()
        .manage(runtime_state)
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init())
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
                    if let Some(0) = remaining_monotonic_secs(&state) {
                        state.deep_focus_locked.store(false, Ordering::SeqCst);
                    }
                    if state.deep_focus_locked.load(Ordering::SeqCst) {
                        api.prevent_close();
                        let _ = window.hide();
                    }
                }
            }
        })
        .setup(|app| {
            let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyP);
            let _ = app.global_shortcut().register(shortcut);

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
                        if let Some(0) = remaining_monotonic_secs(&state) {
                            state.deep_focus_locked.store(false, Ordering::SeqCst);
                        }
                        if !state.deep_focus_locked.load(Ordering::SeqCst) {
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
