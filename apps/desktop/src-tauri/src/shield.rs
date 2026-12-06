#![cfg_attr(not(target_os = "windows"), allow(dead_code, unused_imports))]

use crate::apps::{canonical_exe_id, humanize_exe_name, is_essential_always_allowed};
use crate::icons::get_or_extract_icon_data_url;
use chrono::{Datelike, Local, Timelike};
use serde::{Deserialize, Serialize};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, State};

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RustPolicyRule {
    pub id: String,
    pub difficulty: String,
    pub blocked_exes: Vec<String>,
    #[serde(default)]
    pub blocked_title_keywords: Vec<String>,
    #[serde(default)]
    pub always_allowed_exes: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RustScheduleRule {
    pub id: String,
    pub label: String,
    pub days: Vec<u32>,       // 0=Sun..6=Sat
    pub start_time: String,   // "HH:MM"
    pub duration_min: u32,
    pub policy_id: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ShieldEnforcementConfig {
    pub active: bool,
    pub paused: bool,
    pub blocked_exes: Vec<String>,
    #[serde(default)]
    pub blocked_title_keywords: Vec<String>,
    #[serde(default)]
    pub always_allowed_exes: Vec<String>,
    #[serde(default)]
    pub difficulty: String,
    #[serde(default)]
    pub session_title: String,
    #[serde(default)]
    pub remaining_sec: u64,
    #[serde(default = "default_cooldown")]
    pub next_cooldown_min: u32,
    #[serde(default)]
    pub schedules: Vec<RustScheduleRule>,
    #[serde(default)]
    pub policies: Vec<RustPolicyRule>,
}

fn default_cooldown() -> u32 {
    15
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InterceptionEvent {
    pub app_id: String,
    pub app_name: String,
    pub exe_name: String,
    pub icon_data_url: Option<String>,
    pub window_title: String,
    pub difficulty: String,
    pub remaining_sec: u64,
    pub next_cooldown_min: u32,
    pub timestamp: String,
}

#[derive(Clone, Default)]
pub struct ShieldState {
    pub config: Arc<Mutex<ShieldEnforcementConfig>>,
    pub snooze_until: Arc<Mutex<Option<Instant>>>,
    pub latest_interception: Arc<Mutex<Option<InterceptionEvent>>>,
}

pub struct EffectiveShieldTarget {
    pub blocked_exes: Vec<String>,
    pub blocked_title_keywords: Vec<String>,
    pub always_allowed_exes: Vec<String>,
    pub difficulty: String,
    pub remaining_sec: u64,
    pub next_cooldown_min: u32,
}

fn parse_hhmm(hhmm: &str) -> Option<u32> {
    let (h, m) = hhmm.trim().split_once(':')?;
    let hh = h.parse::<u32>().ok()?;
    let mm = m.parse::<u32>().ok()?;
    if hh < 24 && mm < 60 {
        Some(hh * 60 + mm)
    } else {
        None
    }
}

pub fn matching_schedule_rule<'a>(
    cfg: &'a ShieldEnforcementConfig,
    weekday_sun0: u32,
    minute_of_day: u32,
) -> Option<&'a RustScheduleRule> {
    for sch in &cfg.schedules {
        if !sch.enabled || !sch.days.contains(&weekday_sun0) {
            continue;
        }
        if let Some(start_min) = parse_hhmm(&sch.start_time) {
            let dur = sch.duration_min.max(1);
            let end_min = start_min + dur;
            if minute_of_day >= start_min && minute_of_day < end_min {
                return Some(sch);
            }
        }
    }
    None
}

pub fn resolve_effective_target(
    cfg: &ShieldEnforcementConfig,
    weekday_sun0: u32,
    minute_of_day: u32,
    snoozed: bool,
) -> Option<EffectiveShieldTarget> {
    if snoozed {
        return None;
    }

    if cfg.active && !cfg.paused {
        return Some(EffectiveShieldTarget {
            blocked_exes: cfg.blocked_exes.clone(),
            blocked_title_keywords: cfg.blocked_title_keywords.clone(),
            always_allowed_exes: cfg.always_allowed_exes.clone(),
            difficulty: if cfg.difficulty.is_empty() {
                "timeout".to_string()
            } else {
                cfg.difficulty.clone()
            },
            remaining_sec: cfg.remaining_sec,
            next_cooldown_min: cfg.next_cooldown_min.max(15),
        });
    }

    if let Some(sch) = matching_schedule_rule(cfg, weekday_sun0, minute_of_day) {
        if let Some(pol) = cfg.policies.iter().find(|p| p.id == sch.policy_id) {
            let start_min = parse_hhmm(&sch.start_time).unwrap_or(minute_of_day);
            let end_min = start_min + sch.duration_min.max(1);
            let rem_sec = (end_min.saturating_sub(minute_of_day) as u64) * 60;
            return Some(EffectiveShieldTarget {
                blocked_exes: pol.blocked_exes.clone(),
                blocked_title_keywords: pol.blocked_title_keywords.clone(),
                always_allowed_exes: pol.always_allowed_exes.clone(),
                difficulty: pol.difficulty.clone(),
                remaining_sec: rem_sec,
                next_cooldown_min: 15,
            });
        }
    }

    None
}

impl ShieldState {
    pub fn is_snoozed(&self) -> bool {
        if let Ok(mut guard) = self.snooze_until.lock() {
            if let Some(until) = *guard {
                if Instant::now() < until {
                    return true;
                }
                *guard = None;
            }
        }
        false
    }

    pub fn is_session_actively_enforcing(&self) -> bool {
        let snoozed = self.is_snoozed();
        let Ok(cfg) = self.config.lock() else {
            return false;
        };
        let now = Local::now();
        let weekday_sun0 = now.weekday().num_days_from_sunday();
        let minute_of_day = now.hour() * 60 + now.minute();
        resolve_effective_target(&cfg, weekday_sun0, minute_of_day, snoozed).is_some()
    }

    pub fn is_exe_blocked(&self, exe_name: &str, window_title: &str) -> bool {
        let snoozed = self.is_snoozed();
        let Ok(cfg) = self.config.lock() else {
            return false;
        };
        let now = Local::now();
        let weekday_sun0 = now.weekday().num_days_from_sunday();
        let minute_of_day = now.hour() * 60 + now.minute();
        let Some(target) = resolve_effective_target(&cfg, weekday_sun0, minute_of_day, snoozed)
        else {
            return false;
        };
        matches_effective_target(&target, exe_name, window_title)
    }
}

pub fn is_uwp_essential_title(window_title: &str) -> bool {
    let low = window_title.trim().to_lowercase();
    matches!(
        low.as_str(),
        "settings" | "calculator" | "windows security" | "phone link" | "clock" | "task manager"
    )
}

pub fn matches_effective_target(
    target: &EffectiveShieldTarget,
    exe_name: &str,
    window_title: &str,
) -> bool {
    let lower_exe = canonical_exe_id(exe_name);
    if lower_exe.is_empty() {
        return false;
    }

    // Handle UWP ApplicationFrameHost containers via visible window title while protecting OS essentials
    if lower_exe == "applicationframehost.exe" {
        if window_title.trim().is_empty() || is_uwp_essential_title(window_title) {
            return false;
        }
        let lower_title = window_title.to_lowercase();
        if target.always_allowed_exes.iter().any(|allowed| {
            let a_stem = allowed
                .trim()
                .to_lowercase()
                .strip_suffix(".exe")
                .unwrap_or(allowed.trim())
                .to_string();
            a_stem.len() >= 3 && lower_title.contains(&a_stem)
        }) {
            return false;
        }
        if target.blocked_exes.iter().any(|rule| {
            let r_stem = rule
                .trim()
                .to_lowercase()
                .strip_suffix(".exe")
                .unwrap_or(rule.trim())
                .to_string();
            r_stem.len() >= 3 && lower_title.contains(&r_stem)
        }) {
            return true;
        }
        return target.blocked_title_keywords.iter().any(|kw| {
            let k = kw.trim().to_lowercase();
            !k.is_empty() && lower_title.contains(&k)
        });
    }

    // 1. Emergency safety guard: OS essentials and Always-Allowed apps can NEVER be blocked
    if is_essential_always_allowed(exe_name) {
        return false;
    }

    let stem = lower_exe.strip_suffix(".exe").unwrap_or(&lower_exe);

    let explicitly_allowed = target.always_allowed_exes.iter().any(|allowed| {
        let a = allowed.trim().to_lowercase();
        if a.is_empty() {
            return false;
        }
        let a_stem = a.strip_suffix(".exe").unwrap_or(&a);
        lower_exe == a || stem == a_stem
    });
    if explicitly_allowed {
        return false;
    }

    let exe_hit = target.blocked_exes.iter().any(|rule| {
        let r = rule.trim().to_lowercase();
        if r.is_empty() {
            return false;
        }
        let r_stem = r.strip_suffix(".exe").unwrap_or(&r);
        lower_exe == r || stem == r_stem
    });
    if exe_hit {
        return true;
    }

    if !target.blocked_title_keywords.is_empty() && !window_title.is_empty() {
        let lower_title = window_title.to_lowercase();
        return target.blocked_title_keywords.iter().any(|kw| {
            let k = kw.trim().to_lowercase();
            !k.is_empty() && lower_title.contains(&k)
        });
    }

    false
}

#[cfg(target_os = "windows")]
struct ForegroundHit {
    exe_name: String,
    exe_path: String,
    app_name: String,
    window_title: String,
}

#[cfg(target_os = "windows")]
fn read_hwnd_title(hwnd: windows_sys::Win32::Foundation::HWND) -> String {
    use windows_sys::Win32::UI::WindowsAndMessaging::GetWindowTextW;
    let mut buf = [0u16; 512];
    let len = unsafe { GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if len > 0 {
        String::from_utf16_lossy(&buf[..len as usize])
    } else {
        String::new()
    }
}

#[cfg(target_os = "windows")]
fn check_and_minimize_blocked_foreground(target: &EffectiveShieldTarget) -> Option<ForegroundHit> {
    use crate::apps::{query_process_image_path, resolve_win32_version_name};
    use std::path::Path;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetAncestor, GetForegroundWindow, GetWindowThreadProcessId, ShowWindow, GA_ROOT, SW_MINIMIZE,
    };

    unsafe {
        let fg_hwnd = GetForegroundWindow();
        if fg_hwnd.is_null() {
            return None;
        }
        let root_hwnd = {
            let ancestor = GetAncestor(fg_hwnd, GA_ROOT);
            if ancestor.is_null() {
                fg_hwnd
            } else {
                ancestor
            }
        };

        let mut pid: u32 = 0;
        GetWindowThreadProcessId(root_hwnd, &mut pid);
        if pid == 0 {
            GetWindowThreadProcessId(fg_hwnd, &mut pid);
        }
        if pid == 0 || pid == std::process::id() {
            return None;
        }

        let mut window_title = read_hwnd_title(root_hwnd);
        if window_title.is_empty() && root_hwnd != fg_hwnd {
            window_title = read_hwnd_title(fg_hwnd);
        }

        let exe_path = query_process_image_path(pid).unwrap_or_default();
        let exe_name = Path::new(&exe_path)
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_string();

        if exe_name.is_empty() || !matches_effective_target(target, &exe_name, &window_title) {
            return None;
        }

        // Non-destructive AV-safe enforcement: minimize top-level root window without terminating process
        ShowWindow(root_hwnd, SW_MINIMIZE);

        let app_name = if exe_name.eq_ignore_ascii_case("ApplicationFrameHost.exe")
            && !window_title.trim().is_empty()
        {
            window_title.clone()
        } else {
            resolve_win32_version_name(&exe_path).unwrap_or_else(|| humanize_exe_name(&exe_name))
        };

        Some(ForegroundHit {
            exe_name,
            exe_path,
            app_name,
            window_title,
        })
    }
}

pub fn summon_shield_window(app: &AppHandle) {
    if let Some(shield_win) = app.get_webview_window("shield") {
        let _ = shield_win.set_always_on_top(true);
        let _ = shield_win.unminimize();
        let _ = shield_win.show();
        let _ = shield_win.set_focus();
    } else if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.set_always_on_top(true);
        let _ = main_win.unminimize();
        let _ = main_win.show();
        let _ = main_win.set_focus();
    }
}

pub fn spawn_enforcement_loop(app: AppHandle, shield_state: ShieldState) {
    #[cfg(target_os = "windows")]
    std::thread::spawn(move || {
        let mut last_emitted: Option<(String, Instant)> = None;

        loop {
            std::thread::sleep(Duration::from_millis(400));

            let snoozed = shield_state.is_snoozed();
            let cfg = match shield_state.config.lock() {
                Ok(guard) => guard.clone(),
                Err(_) => continue,
            };

            let now = Local::now();
            let weekday_sun0 = now.weekday().num_days_from_sunday();
            let minute_of_day = now.hour() * 60 + now.minute();

            let Some(target) = resolve_effective_target(&cfg, weekday_sun0, minute_of_day, snoozed)
            else {
                last_emitted = None;
                continue;
            };

            if target.blocked_exes.is_empty() && target.blocked_title_keywords.is_empty() {
                continue;
            }

            if let Some(hit) = check_and_minimize_blocked_foreground(&target) {
                let app_id = canonical_exe_id(&hit.exe_name);
                let event = InterceptionEvent {
                    app_id: app_id.clone(),
                    app_name: hit.app_name,
                    exe_name: hit.exe_name,
                    icon_data_url: get_or_extract_icon_data_url(&hit.exe_path),
                    window_title: hit.window_title,
                    difficulty: target.difficulty.clone(),
                    remaining_sec: target.remaining_sec,
                    next_cooldown_min: target.next_cooldown_min,
                    timestamp: chrono::Utc::now().to_rfc3339(),
                };

                if let Ok(mut guard) = shield_state.latest_interception.lock() {
                    *guard = Some(event.clone());
                }

                // Summon dedicated always-on-top Shield Overlay window (fallback to main)
                summon_shield_window(&app);

                let should_emit = match &last_emitted {
                    Some((prev_id, prev_ts))
                        if prev_id == &app_id && prev_ts.elapsed() < Duration::from_secs(2) =>
                    {
                        false
                    }
                    _ => true,
                };

                if should_emit {
                    last_emitted = Some((app_id, Instant::now()));
                    let _ = app.emit("parry://interception", &event);
                }
            }
        }
    });

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (
            app,
            shield_state,
            Duration::from_millis(400),
            Instant::now(),
            humanize_exe_name,
            get_or_extract_icon_data_url,
            Local::now().weekday(),
        );
    }
}

#[tauri::command]
pub fn configure_shield_enforcement(
    app: AppHandle,
    state: State<'_, ShieldState>,
    config: ShieldEnforcementConfig,
) {
    let release_overlay = !config.active || config.paused;
    if let Ok(mut guard) = state.config.lock() {
        *guard = config;
    }
    if release_overlay {
        if let Some(shield_win) = app.get_webview_window("shield") {
            let _ = shield_win.hide();
        }
        if let Some(main_win) = app.get_webview_window("main") {
            let _ = main_win.set_always_on_top(false);
        }
    }
}

#[tauri::command]
pub fn dismiss_shield_overlay(app: AppHandle) {
    if let Some(shield_win) = app.get_webview_window("shield") {
        let _ = shield_win.hide();
    }
    if let Some(main_win) = app.get_webview_window("main") {
        let _ = main_win.set_always_on_top(false);
    }
}

#[tauri::command]
pub fn snooze_shield_enforcement(
    app: AppHandle,
    state: State<'_, ShieldState>,
    minutes: u64,
) {
    let dur = Duration::from_secs(minutes.max(1) * 60);
    if let Ok(mut guard) = state.snooze_until.lock() {
        *guard = Some(Instant::now() + dur);
    }
    dismiss_shield_overlay(app);
}

#[tauri::command]
pub fn get_latest_interception(state: State<'_, ShieldState>) -> Option<InterceptionEvent> {
    state
        .latest_interception
        .lock()
        .ok()
        .and_then(|g| g.clone())
}

#[tauri::command]
pub fn test_shield_interception(
    app: AppHandle,
    state: State<'_, ShieldState>,
    app_name: Option<String>,
) -> InterceptionEvent {
    let (difficulty, remaining_sec, next_cooldown_min) = state
        .config
        .lock()
        .map(|cfg| {
            let diff = if cfg.difficulty.trim().is_empty() {
                "timeout".to_string()
            } else {
                cfg.difficulty.clone()
            };
            let rem = if cfg.remaining_sec > 0 {
                cfg.remaining_sec
            } else {
                1500
            };
            (diff, rem, cfg.next_cooldown_min.max(15))
        })
        .unwrap_or_else(|_| ("timeout".to_string(), 1500, 15));

    let label = app_name
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "Shield Diagnostic Preview".to_string());

    let event = InterceptionEvent {
        app_id: "diagnostic-preview".to_string(),
        app_name: label.clone(),
        exe_name: "diagnostic-preview.exe".to_string(),
        icon_data_url: None,
        window_title: label,
        difficulty,
        remaining_sec,
        next_cooldown_min,
        timestamp: chrono::Utc::now().to_rfc3339(),
    };

    if let Ok(mut guard) = state.latest_interception.lock() {
        *guard = Some(event.clone());
    }
    summon_shield_window(&app);
    let _ = app.emit("parry://interception", &event);
    event
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn never_blocks_essential_or_explicitly_allowed_apps() {
        let target = EffectiveShieldTarget {
            blocked_exes: vec![
                "Discord.exe".into(),
                "SystemSettings.exe".into(),
                "CalculatorApp.exe".into(),
                "chrome.exe".into(),
            ],
            blocked_title_keywords: vec!["reddit".into()],
            always_allowed_exes: vec!["chrome.exe".into()],
            difficulty: "deep_focus".into(),
            remaining_sec: 900,
            next_cooldown_min: 15,
        };

        assert!(!matches_effective_target(&target, "SystemSettings.exe", "Settings"));
        assert!(!matches_effective_target(&target, "CalculatorApp.exe", "Calculator"));
        assert!(!matches_effective_target(&target, "Taskmgr.exe", "Task Manager"));
        assert!(!matches_effective_target(&target, "PhoneExperienceHost.exe", "Phone Link"));
        assert!(!matches_effective_target(&target, "chrome.exe", "r/programming - Reddit"));
        assert!(matches_effective_target(&target, "discord.exe", "General - Discord"));
    }

    #[test]
    fn matches_recurring_schedule_window_automatically() {
        let cfg = ShieldEnforcementConfig {
            active: false,
            paused: false,
            schedules: vec![RustScheduleRule {
                id: "sch-1".into(),
                label: "Morning".into(),
                days: vec![1, 2, 3, 4, 5],
                start_time: "09:00".into(),
                duration_min: 90,
                policy_id: "pol-1".into(),
                enabled: true,
            }],
            policies: vec![RustPolicyRule {
                id: "pol-1".into(),
                difficulty: "timeout".into(),
                blocked_exes: vec!["Steam.exe".into()],
                blocked_title_keywords: vec!["twitch".into()],
                always_allowed_exes: vec![],
            }],
            ..Default::default()
        };

        // Monday 09:30 (570 min) matches schedule cleanly
        let active = resolve_effective_target(&cfg, 1, 9 * 60 + 30, false)
            .expect("Monday 09:30 should enforce active schedule");
        assert!(matches_effective_target(&active, "steam.exe", "Steam"));
        assert!(matches_effective_target(&active, "msedge.exe", "Twitch Stream"));
        assert!(!matches_effective_target(&active, "msedge.exe", "Documentation"));

        // Sunday 09:30 does not enforce weekday schedule
        assert!(resolve_effective_target(&cfg, 0, 9 * 60 + 30, false).is_none());
        // Snoozed pauses enforcement cleanly
        assert!(resolve_effective_target(&cfg, 1, 9 * 60 + 30, true).is_none());
    }
}
