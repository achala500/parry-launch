#![cfg_attr(not(target_os = "windows"), allow(dead_code))]

use crate::apps::{
    canonical_exe_id, categorize_app, humanize_exe_name, is_system_noise, productivity_bucket,
};
use crate::icons::{app_data_dir, get_or_extract_icon_data_url};
use crate::shield::ShieldState;
use chrono::{Local, NaiveDate, Timelike};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::State;

const TICK_SECONDS: u64 = 2;
const IDLE_THRESHOLD_MS: u64 = 120_000;
const FLUSH_INTERVAL_SECS: u64 = 30;

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HourBucket {
    pub focused_sec: u64,
    pub productive_sec: u64,
    pub neutral_sec: u64,
    pub distracting_sec: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StoredAppMeta {
    pub name: String,
    pub exe_name: String,
    pub exe_path: String,
    pub category: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyScreenTime {
    pub app_seconds: HashMap<String, u64>,
    pub app_meta: HashMap<String, StoredAppMeta>,
    pub hours: Vec<HourBucket>,
    pub pickups: u32,
    #[serde(default)]
    pub last_app_id: Option<String>,
}

impl Default for DailyScreenTime {
    fn default() -> Self {
        Self {
            app_seconds: HashMap::new(),
            app_meta: HashMap::new(),
            hours: vec![HourBucket::default(); 24],
            pickups: 0,
            last_app_id: None,
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenTimeStore {
    pub days: HashMap<String, DailyScreenTime>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryBreakdown {
    pub focused_sec: u64,
    pub productive_sec: u64,
    pub neutral_sec: u64,
    pub distracting_sec: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageBucket {
    pub label: String,
    pub focused_sec: u64,
    pub productive_sec: u64,
    pub neutral_sec: u64,
    pub distracting_sec: u64,
    pub total_sec: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RankedAppUsage {
    pub app_id: String,
    pub name: String,
    pub exe_name: String,
    pub category: String,
    pub seconds: u64,
    pub share_pct: u8,
    pub icon_data_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScreenTimeSummary {
    pub range: String,
    pub total_seconds: u64,
    pub daily_average_seconds: u64,
    pub delta_percent: Option<i32>,
    pub focus_score: u8,
    pub pickups: u32,
    pub categories: CategoryBreakdown,
    pub buckets: Vec<UsageBucket>,
    pub top_apps: Vec<RankedAppUsage>,
    pub tracking_active: bool,
    pub has_data: bool,
}

#[derive(Clone)]
pub struct ScreenTimeState {
    pub store: Arc<Mutex<ScreenTimeStore>>,
    pub storage_path: PathBuf,
}

impl ScreenTimeState {
    pub fn load_default() -> Self {
        let storage_path = app_data_dir().join("screentime.json");
        let store = fs::read_to_string(&storage_path)
            .ok()
            .and_then(|raw| serde_json::from_str::<ScreenTimeStore>(&raw).ok())
            .unwrap_or_default();
        Self {
            store: Arc::new(Mutex::new(store)),
            storage_path,
        }
    }

    pub fn flush(&self) {
        let Ok(guard) = self.store.lock() else {
            return;
        };
        if let Ok(json) = serde_json::to_string_pretty(&*guard) {
            let tmp = self.storage_path.with_extension("json.tmp");
            if fs::write(&tmp, json).is_ok() {
                let _ = fs::rename(&tmp, &self.storage_path);
            }
        }
    }
}

pub fn compute_focus_score(cat: &CategoryBreakdown) -> u8 {
    let total = cat.focused_sec + cat.productive_sec + cat.neutral_sec + cat.distracting_sec;
    if total == 0 {
        return 0;
    }
    let positive = (cat.focused_sec as f64) * 1.0
        + (cat.productive_sec as f64) * 0.85
        + (cat.neutral_sec as f64) * 0.45;
    let ratio = (positive / total as f64).clamp(0.0, 1.0);
    (ratio * 100.0).round() as u8
}

pub fn compute_delta_percent(current: u64, previous: u64) -> Option<i32> {
    if previous < 60 {
        return None;
    }
    let diff = current as f64 - previous as f64;
    Some(((diff / previous as f64) * 100.0).round() as i32)
}

#[cfg(target_os = "windows")]
fn get_user_idle_ms() -> u64 {
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};

    unsafe {
        let mut lii = LASTINPUTINFO {
            cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };
        if GetLastInputInfo(&mut lii) == 0 {
            return 0;
        }
        let now = GetTickCount();
        now.wrapping_sub(lii.dwTime) as u64
    }
}

#[cfg(target_os = "windows")]
fn sample_active_foreground() -> Option<(String, String, String, String)> {
    use crate::apps::{query_process_image_path, resolve_win32_version_name};
    use std::path::Path;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId,
    };

    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return None;
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 || pid == std::process::id() {
            return None;
        }

        let exe_path = query_process_image_path(pid)?;
        let exe_name = Path::new(&exe_path)
            .file_name()
            .and_then(|s| s.to_str())?
            .to_string();
        if is_system_noise(&exe_name) {
            return None;
        }

        let mut buf = [0u16; 256];
        let len = GetWindowTextW(hwnd, buf.as_mut_ptr(), buf.len() as i32);
        let title = if len > 0 {
            String::from_utf16_lossy(&buf[..len as usize])
        } else {
            String::new()
        };

        let app_name = resolve_win32_version_name(&exe_path)
            .unwrap_or_else(|| humanize_exe_name(&exe_name));

        Some((exe_name, exe_path, app_name, title))
    }
}

pub fn record_sample(
    store: &mut ScreenTimeStore,
    date_key: &str,
    hour: usize,
    exe_name: &str,
    exe_path: &str,
    app_name: &str,
    in_focus_session: bool,
    is_blocked: bool,
    seconds: u64,
) {
    if is_system_noise(exe_name) || hour >= 24 {
        return;
    }
    let app_id = canonical_exe_id(exe_name);
    let category = categorize_app(exe_name, app_name).to_string();
    let day = store.days.entry(date_key.to_string()).or_default();
    if day.hours.len() < 24 {
        day.hours.resize(24, HourBucket::default());
    }

    if day.last_app_id.as_deref() != Some(app_id.as_str()) {
        day.pickups = day.pickups.saturating_add(1);
        day.last_app_id = Some(app_id.clone());
    }

    *day.app_seconds.entry(app_id.clone()).or_insert(0) += seconds;
    day.app_meta.insert(
        app_id,
        StoredAppMeta {
            name: app_name.to_string(),
            exe_name: exe_name.to_string(),
            exe_path: exe_path.to_string(),
            category: category.clone(),
        },
    );

    let bucket = &mut day.hours[hour];
    if is_blocked {
        bucket.distracting_sec += seconds;
    } else if in_focus_session {
        bucket.focused_sec += seconds;
    } else {
        match productivity_bucket(&category) {
            "productive" => bucket.productive_sec += seconds,
            "distracting" => bucket.distracting_sec += seconds,
            _ => bucket.neutral_sec += seconds,
        }
    }
}

pub fn spawn_tracker_loop(screen_time: ScreenTimeState, shield_state: ShieldState) {
    #[cfg(target_os = "windows")]
    std::thread::spawn(move || {
        let mut last_flush = Instant::now();
        loop {
            std::thread::sleep(Duration::from_secs(TICK_SECONDS));

            if get_user_idle_ms() <= IDLE_THRESHOLD_MS {
                if let Some((exe_name, exe_path, app_name, title)) = sample_active_foreground() {
                    let now = Local::now();
                    let date_key = now.format("%Y-%m-%d").to_string();
                    let hour = now.hour() as usize;
                    let in_focus = shield_state.is_session_actively_enforcing();
                    let blocked = shield_state.is_exe_blocked(&exe_name, &title);

                    if let Ok(mut guard) = screen_time.store.lock() {
                        record_sample(
                            &mut guard,
                            &date_key,
                            hour,
                            &exe_name,
                            &exe_path,
                            &app_name,
                            in_focus,
                            blocked,
                            TICK_SECONDS,
                        );
                    }
                }
            }

            if last_flush.elapsed() >= Duration::from_secs(FLUSH_INTERVAL_SECS) {
                screen_time.flush();
                last_flush = Instant::now();
            }
        }
    });

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (
            screen_time,
            shield_state,
            TICK_SECONDS,
            IDLE_THRESHOLD_MS,
            FLUSH_INTERVAL_SECS,
            Duration::from_secs(1),
            Instant::now(),
            Local::now().hour(),
        );
    }
}

pub fn build_summary(
    store: &ScreenTimeStore,
    range: &str,
    today: NaiveDate,
    resolve_icons: bool,
) -> ScreenTimeSummary {
    let normalized_range = match range {
        "7d" => "7d",
        "30d" => "30d",
        _ => "today",
    };

    let day_count: i64 = match normalized_range {
        "7d" => 7,
        "30d" => 30,
        _ => 1,
    };

    let mut categories = CategoryBreakdown {
        focused_sec: 0,
        productive_sec: 0,
        neutral_sec: 0,
        distracting_sec: 0,
    };
    let mut app_totals: HashMap<String, u64> = HashMap::new();
    let mut app_metas: HashMap<String, StoredAppMeta> = HashMap::new();
    let mut pickups: u32 = 0;
    let mut buckets: Vec<UsageBucket> = Vec::new();

    if normalized_range == "today" {
        let key = today.format("%Y-%m-%d").to_string();
        let day = store.days.get(&key);
        for h in 0..24 {
            let hb = day
                .and_then(|d| d.hours.get(h))
                .cloned()
                .unwrap_or_default();
            categories.focused_sec += hb.focused_sec;
            categories.productive_sec += hb.productive_sec;
            categories.neutral_sec += hb.neutral_sec;
            categories.distracting_sec += hb.distracting_sec;
            let total = hb.focused_sec + hb.productive_sec + hb.neutral_sec + hb.distracting_sec;
            buckets.push(UsageBucket {
                label: format!("{:02}:00", h),
                focused_sec: hb.focused_sec,
                productive_sec: hb.productive_sec,
                neutral_sec: hb.neutral_sec,
                distracting_sec: hb.distracting_sec,
                total_sec: total,
            });
        }
        if let Some(d) = day {
            pickups = d.pickups;
            for (k, v) in &d.app_seconds {
                *app_totals.entry(k.clone()).or_insert(0) += *v;
            }
            for (k, m) in &d.app_meta {
                app_metas.insert(k.clone(), m.clone());
            }
        }
    } else {
        for offset in (0..day_count).rev() {
            let date = today - chrono::Duration::days(offset);
            let key = date.format("%Y-%m-%d").to_string();
            let mut f = 0u64;
            let mut p = 0u64;
            let mut n = 0u64;
            let mut dis = 0u64;
            if let Some(d) = store.days.get(&key) {
                pickups = pickups.saturating_add(d.pickups);
                for hb in &d.hours {
                    f += hb.focused_sec;
                    p += hb.productive_sec;
                    n += hb.neutral_sec;
                    dis += hb.distracting_sec;
                }
                for (k, v) in &d.app_seconds {
                    *app_totals.entry(k.clone()).or_insert(0) += *v;
                }
                for (k, m) in &d.app_meta {
                    app_metas.insert(k.clone(), m.clone());
                }
            }
            categories.focused_sec += f;
            categories.productive_sec += p;
            categories.neutral_sec += n;
            categories.distracting_sec += dis;
            let label = if day_count <= 7 {
                date.format("%a").to_string()
            } else {
                date.format("%m/%d").to_string()
            };
            buckets.push(UsageBucket {
                label,
                focused_sec: f,
                productive_sec: p,
                neutral_sec: n,
                distracting_sec: dis,
                total_sec: f + p + n + dis,
            });
        }
    }

    // Compute previous period total for delta %
    let mut prev_total = 0u64;
    for offset in day_count..(day_count * 2) {
        let date = today - chrono::Duration::days(offset);
        let key = date.format("%Y-%m-%d").to_string();
        if let Some(d) = store.days.get(&key) {
            for hb in &d.hours {
                prev_total +=
                    hb.focused_sec + hb.productive_sec + hb.neutral_sec + hb.distracting_sec;
            }
        }
    }

    let total_seconds = categories.focused_sec
        + categories.productive_sec
        + categories.neutral_sec
        + categories.distracting_sec;
    let daily_average_seconds = if day_count > 0 {
        total_seconds / (day_count as u64)
    } else {
        total_seconds
    };

    let mut ranked: Vec<RankedAppUsage> = app_totals
        .into_iter()
        .filter(|(_, secs)| *secs > 0)
        .map(|(app_id, seconds)| {
            let meta = app_metas.get(&app_id);
            let exe_name = meta
                .map(|m| m.exe_name.clone())
                .unwrap_or_else(|| app_id.clone());
            let name = meta
                .map(|m| m.name.clone())
                .unwrap_or_else(|| humanize_exe_name(&exe_name));
            let category = meta
                .map(|m| m.category.clone())
                .unwrap_or_else(|| categorize_app(&exe_name, &name).to_string());
            let icon_data_url = if resolve_icons {
                meta.and_then(|m| get_or_extract_icon_data_url(&m.exe_path))
            } else {
                None
            };
            let share_pct = if total_seconds > 0 {
                (((seconds as f64 / total_seconds as f64) * 100.0).round() as u8).min(100)
            } else {
                0
            };
            RankedAppUsage {
                app_id,
                name,
                exe_name,
                category,
                seconds,
                share_pct,
                icon_data_url,
            }
        })
        .collect();

    ranked.sort_by(|a, b| b.seconds.cmp(&a.seconds));
    ranked.truncate(15);

    ScreenTimeSummary {
        range: normalized_range.to_string(),
        total_seconds,
        daily_average_seconds,
        delta_percent: compute_delta_percent(total_seconds, prev_total),
        focus_score: compute_focus_score(&categories),
        pickups,
        categories,
        buckets,
        top_apps: ranked,
        tracking_active: true,
        has_data: total_seconds > 0,
    }
}

#[tauri::command]
pub fn get_screen_time_summary(
    state: State<'_, ScreenTimeState>,
    range: String,
) -> ScreenTimeSummary {
    let today = Local::now().date_naive();
    let store = state.store.lock().map(|g| g.clone()).unwrap_or_default();
    build_summary(&store, &range, today, true)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn screen_time_aggregation_focus_score_and_delta_work_accurately() {
        let mut store = ScreenTimeStore::default();
        let today = NaiveDate::from_ymd_opt(2026, 12, 6).unwrap();
        let yesterday = NaiveDate::from_ymd_opt(2026, 12, 5).unwrap();

        // Yesterday: 1000s total
        record_sample(
            &mut store,
            &yesterday.format("%Y-%m-%d").to_string(),
            10,
            "Discord.exe",
            r"C:\Discord\Discord.exe",
            "Discord",
            false,
            false,
            1000,
        );

        // Today: 600s focused Code.exe + 200s distracting Discord.exe = 800s (-20% vs yesterday)
        record_sample(
            &mut store,
            &today.format("%Y-%m-%d").to_string(),
            9,
            "Code.exe",
            r"C:\VSCode\Code.exe",
            "Visual Studio Code",
            true,
            false,
            600,
        );
        record_sample(
            &mut store,
            &today.format("%Y-%m-%d").to_string(),
            14,
            "Discord.exe",
            r"C:\Discord\Discord.exe",
            "Discord",
            false,
            false,
            200,
        );

        let summary = build_summary(&store, "today", today, false);
        assert!(summary.has_data);
        assert_eq!(summary.total_seconds, 800);
        assert_eq!(summary.delta_percent, Some(-20));
        assert_eq!(summary.focus_score, 75);
        assert_eq!(summary.pickups, 2);
        assert_eq!(summary.buckets.len(), 24);
        assert_eq!(summary.buckets[9].focused_sec, 600);
        assert_eq!(summary.buckets[14].distracting_sec, 200);
        assert_eq!(summary.top_apps.len(), 2);
        assert_eq!(summary.top_apps[0].name, "Visual Studio Code");
        assert_eq!(summary.top_apps[0].seconds, 600);
    }
}
