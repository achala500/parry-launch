#![cfg_attr(not(target_os = "windows"), allow(dead_code))]

use crate::icons::get_or_extract_icon_data_url;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::path::Path;
use sysinfo::{ProcessesToUpdate, System};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct InstalledApp {
    pub id: String,
    pub name: String,
    pub exe_name: String,
    pub exe_path: String,
    pub category: String,
    pub icon_data_url: Option<String>,
    pub is_running: bool,
}

const SYSTEM_NOISE_SUBSTRINGS: &[&str] = &[
    "svchost",
    "csrss",
    "dwm",
    "conhost",
    "explorer",
    "runtimebroker",
    "searchhost",
    "searchapp",
    "searchindexer",
    "startmenuexperiencehost",
    "shellexperiencehost",
    "textinputhost",
    "backgroundtaskhost",
    "taskmgr",
    "applicationframehost",
    "systemsettings",
    "msedgewebview2",
    "webview2",
    "parry",
    "sihost",
    "ctfmon",
    "smss",
    "wininit",
    "winlogon",
    "lsass",
    "services",
    "fontdrvhost",
    "spoolsv",
    "audiodg",
    "dllhost",
    "taskhostw",
    "wmiprvse",
    "smartscreen",
    "securityhealth",
    "lockapp",
    "widgetservice",
    "widgets",
    "phoneexperiencehost",
    "gamebar",
    "unins000",
    "uninstall",
    "setup",
    "updater",
    "crashhandler",
    "crashpad",
    "helper",
    "elevation_service",
    "msiexec",
];

pub const ESSENTIAL_ALWAYS_ALLOWED_STEMS: &[&str] = &[
    "systemsettings",
    "calc",
    "calculatorapp",
    "phoneexperiencehost",
    "phonelink",
    "sechealthui",
    "securityhealthsystray",
    "securityhealthservice",
    "time",
    "taskmgr",
    "explorer",
    "parry",
    "parry-desktop",
];

pub fn is_essential_always_allowed(exe_name: &str) -> bool {
    let lower = exe_name.trim().to_lowercase();
    if lower.is_empty() {
        return true;
    }
    let stem = lower.strip_suffix(".exe").unwrap_or(&lower);
    ESSENTIAL_ALWAYS_ALLOWED_STEMS
        .iter()
        .any(|s| stem == *s || stem.starts_with(s))
}

pub fn is_system_noise(exe_name: &str) -> bool {
    let lower = exe_name.trim().to_lowercase();
    if lower.is_empty() {
        return true;
    }
    if is_essential_always_allowed(&lower) {
        return true;
    }
    let stem = lower.strip_suffix(".exe").unwrap_or(&lower);
    if stem == "update" || stem == "squirrel" {
        return true;
    }
    SYSTEM_NOISE_SUBSTRINGS
        .iter()
        .any(|noise| stem == *noise || stem.starts_with(noise) || stem.contains(noise))
}

pub fn humanize_exe_name(exe_name: &str) -> String {
    let stem = exe_name
        .trim()
        .rsplit(['\\', '/'])
        .next()
        .unwrap_or(exe_name)
        .strip_suffix(".exe")
        .or_else(|| exe_name.strip_suffix(".EXE"))
        .unwrap_or(exe_name);

    let known = match stem.to_lowercase().as_str() {
        "chrome" => Some("Google Chrome"),
        "msedge" => Some("Microsoft Edge"),
        "firefox" => Some("Mozilla Firefox"),
        "brave" => Some("Brave Browser"),
        "opera" | "opera_gx" => Some("Opera"),
        "vivaldi" => Some("Vivaldi"),
        "arc" => Some("Arc"),
        "discord" => Some("Discord"),
        "slack" => Some("Slack"),
        "telegram" => Some("Telegram"),
        "whatsapp" => Some("WhatsApp"),
        "teams" | "ms-teams" => Some("Microsoft Teams"),
        "signal" => Some("Signal"),
        "spotify" => Some("Spotify"),
        "vlc" => Some("VLC Media Player"),
        "steam" => Some("Steam"),
        "epicgameslauncher" => Some("Epic Games Launcher"),
        "riotclientservices" | "riotclientux" => Some("Riot Client"),
        "battle.net" => Some("Battle.net"),
        "code" => Some("Visual Studio Code"),
        "cursor" => Some("Cursor"),
        "notion" => Some("Notion"),
        "obsidian" => Some("Obsidian"),
        "figma" => Some("Figma"),
        "winword" => Some("Microsoft Word"),
        "excel" => Some("Microsoft Excel"),
        "powerpnt" => Some("Microsoft PowerPoint"),
        "onenote" => Some("Microsoft OneNote"),
        "outlook" | "olk" => Some("Microsoft Outlook"),
        "idea64" => Some("IntelliJ IDEA"),
        "pycharm64" => Some("PyCharm"),
        "webstorm64" => Some("WebStorm"),
        "devenv" => Some("Visual Studio"),
        "windowsterminal" | "wt" => Some("Windows Terminal"),
        "blender" => Some("Blender"),
        "photoshop" => Some("Adobe Photoshop"),
        "premiere" => Some("Adobe Premiere Pro"),
        "obs64" => Some("OBS Studio"),
        _ => None,
    };

    if let Some(name) = known {
        return name.to_string();
    }

    stem.split(['_', '-', '.'])
        .filter(|part| !part.is_empty())
        .map(|part| {
            let mut chars = part.chars();
            match chars.next() {
                Some(first) => format!("{}{}", first.to_uppercase(), chars.as_str()),
                None => String::new(),
            }
        })
        .collect::<Vec<_>>()
        .join(" ")
}

pub fn categorize_app(exe_name: &str, display_name: &str) -> &'static str {
    let key = format!("{} {}", exe_name.to_lowercase(), display_name.to_lowercase());

    if [
        "chrome", "msedge", "firefox", "brave", "opera", "vivaldi", "arc", "zen", "safari",
        "waterfox", "librewolf", "browser",
    ]
    .iter()
    .any(|k| key.contains(k))
    {
        return "Browsers";
    }

    if [
        "discord", "slack", "telegram", "whatsapp", "teams", "signal", "messenger", "skype",
        "wechat", "line", "viber", "zoom", "element", "guilded", "twitter", "reddit", "tiktok",
        "instagram",
    ]
    .iter()
    .any(|k| key.contains(k))
    {
        return "Social & Chat";
    }

    if [
        "steam", "epicgames", "riot", "valorant", "league", "minecraft", "roblox", "battle.net",
        "ubisoft", "ea desktop", "origin", "gog", "xbox", "playnite", "genshin", "fortnite",
        "cs2", "dota", "overwatch", "apex", "game",
    ]
    .iter()
    .any(|k| key.contains(k))
    {
        return "Gaming";
    }

    if [
        "spotify", "vlc", "netflix", "disney", "twitch", "plex", "itunes", "music", "tidal",
        "foobar", "mpv", "obs", "audacity", "mediaplayer", "potplayer", "kodi",
    ]
    .iter()
    .any(|k| key.contains(k))
    {
        return "Media";
    }

    if [
        "code", "cursor", "visual studio", "devenv", "notion", "obsidian", "figma", "word",
        "excel", "powerpoint", "onenote", "outlook", "intellij", "idea64", "pycharm", "webstorm",
        "rider", "goland", "clion", "android studio", "terminal", "postman", "docker", "blender",
        "photoshop", "illustrator", "premiere", "afterfx", "davinci", "linear", "todoist",
        "anki", "zotero", "sublime", "notepad++", "zed", "windsurf",
    ]
    .iter()
    .any(|k| key.contains(k))
    {
        return "Productivity";
    }

    "Other"
}

pub fn productivity_bucket(category: &str) -> &'static str {
    match category {
        "Productivity" => "productive",
        "Gaming" | "Social & Chat" | "Media" => "distracting",
        _ => "neutral",
    }
}

pub fn canonical_exe_id(exe_name: &str) -> String {
    exe_name.trim().to_lowercase()
}

pub fn clean_exe_path(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    // Strip icon index suffix like ",0" or ",-101"
    let without_idx = if let Some(comma) = trimmed.rfind(',') {
        let after = trimmed[comma + 1..].trim();
        if after.starts_with('-') || after.chars().all(|c| c.is_ascii_digit()) {
            &trimmed[..comma]
        } else {
            trimmed
        }
    } else {
        trimmed
    };

    let unquoted = without_idx.trim().trim_matches('"').trim();
    if unquoted.to_lowercase().ends_with(".exe") && Path::new(unquoted).exists() {
        return Some(unquoted.to_string());
    }

    // Handle quoted command line like `"C:\Path\App.exe" --arg`
    if let Some(rest) = trimmed.strip_prefix('"') {
        if let Some(end_quote) = rest.find('"') {
            let candidate = &rest[..end_quote];
            if candidate.to_lowercase().ends_with(".exe") && Path::new(candidate).exists() {
                return Some(candidate.to_string());
            }
        }
    }

    None
}

#[cfg(target_os = "windows")]
pub fn resolve_win32_version_name(exe_path: &str) -> Option<String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Storage::FileSystem::{
        GetFileVersionInfoSizeW, GetFileVersionInfoW, VerQueryValueW,
    };

    let wide: Vec<u16> = OsStr::new(exe_path)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    unsafe {
        let mut handle: u32 = 0;
        let size = GetFileVersionInfoSizeW(wide.as_ptr(), &mut handle);
        if size == 0 {
            return None;
        }
        let mut data = vec![0u8; size as usize];
        if GetFileVersionInfoW(
            wide.as_ptr(),
            0,
            size,
            data.as_mut_ptr() as *mut core::ffi::c_void,
        ) == 0
        {
            return None;
        }

        // Read language + codepage translation table
        let trans_query: Vec<u16> = OsStr::new("\\VarFileInfo\\Translation")
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let mut trans_ptr: *mut core::ffi::c_void = std::ptr::null_mut();
        let mut trans_len: u32 = 0;
        let (lang, codepage) = if VerQueryValueW(
            data.as_ptr() as *const core::ffi::c_void,
            trans_query.as_ptr(),
            &mut trans_ptr,
            &mut trans_len,
        ) != 0
            && trans_len >= 4
            && !trans_ptr.is_null()
        {
            let pair = std::slice::from_raw_parts(trans_ptr as *const u16, 2);
            (pair[0], pair[1])
        } else {
            (0x0409u16, 0x04B0u16)
        };

        for field in ["FileDescription", "ProductName"] {
            let sub = format!("\\StringFileInfo\\{:04x}{:04x}\\{}", lang, codepage, field);
            let sub_w: Vec<u16> = OsStr::new(&sub)
                .encode_wide()
                .chain(std::iter::once(0))
                .collect();
            let mut val_ptr: *mut core::ffi::c_void = std::ptr::null_mut();
            let mut val_len: u32 = 0;
            if VerQueryValueW(
                data.as_ptr() as *const core::ffi::c_void,
                sub_w.as_ptr(),
                &mut val_ptr,
                &mut val_len,
            ) != 0
                && val_len > 1
                && !val_ptr.is_null()
            {
                let slice = std::slice::from_raw_parts(val_ptr as *const u16, val_len as usize);
                let text = String::from_utf16_lossy(slice)
                    .trim_matches('\0')
                    .trim()
                    .to_string();
                if !text.is_empty() && !text.to_lowercase().ends_with(".exe") {
                    return Some(text);
                }
            }
        }
        None
    }
}

#[cfg(not(target_os = "windows"))]
#[allow(dead_code)]
pub fn resolve_win32_version_name(_exe_path: &str) -> Option<String> {
    None
}

#[cfg(target_os = "windows")]
pub fn query_process_image_path(pid: u32) -> Option<String> {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_NAME_WIN32,
        PROCESS_QUERY_LIMITED_INFORMATION,
    };

    unsafe {
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle.is_null() {
            return None;
        }
        let mut buf = [0u16; 1024];
        let mut len = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(handle, PROCESS_NAME_WIN32, buf.as_mut_ptr(), &mut len);
        CloseHandle(handle);
        if ok != 0 && len > 0 {
            Some(String::from_utf16_lossy(&buf[..len as usize]))
        } else {
            None
        }
    }
}

#[cfg(target_os = "windows")]
fn discover_visible_window_apps() -> Vec<(String, String, Option<String>)> {
    use windows_sys::Win32::Foundation::{BOOL, HWND, LPARAM};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetWindowTextLengthW, GetWindowTextW, GetWindowThreadProcessId,
        IsWindowVisible,
    };

    unsafe extern "system" fn enum_cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
        if IsWindowVisible(hwnd) == 0 {
            return 1;
        }
        let title_len = GetWindowTextLengthW(hwnd);
        if title_len <= 0 {
            return 1;
        }
        let mut title_buf = vec![0u16; (title_len + 1) as usize];
        let read = GetWindowTextW(hwnd, title_buf.as_mut_ptr(), title_buf.len() as i32);
        if read <= 0 {
            return 1;
        }
        let title = String::from_utf16_lossy(&title_buf[..read as usize])
            .trim()
            .to_string();
        if title.is_empty() {
            return 1;
        }

        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 || pid == std::process::id() {
            return 1;
        }

        let out = &mut *(lparam as *mut Vec<(u32, String)>);
        out.push((pid, title));
        1
    }

    let mut pids: Vec<(u32, String)> = Vec::new();
    unsafe {
        EnumWindows(
            Some(enum_cb),
            &mut pids as *mut Vec<(u32, String)> as LPARAM,
        );
    }

    let mut results = Vec::new();
    let mut seen_pids = HashSet::new();
    for (pid, _title) in pids {
        if !seen_pids.insert(pid) {
            continue;
        }
        if let Some(path) = query_process_image_path(pid) {
            if let Some(file_name) = Path::new(&path).file_name().and_then(|s| s.to_str()) {
                if !is_system_noise(file_name) {
                    let display = resolve_win32_version_name(&path);
                    results.push((file_name.to_string(), path, display));
                }
            }
        }
    }
    results
}

#[cfg(target_os = "windows")]
fn read_reg_sz(hkey: windows_sys::Win32::System::Registry::HKEY, name: &str) -> Option<String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::System::Registry::{RegQueryValueExW, REG_EXPAND_SZ, REG_SZ};

    let wide: Vec<u16> = OsStr::new(name)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    let mut reg_type: u32 = 0;
    let mut buf_size: u32 = 0;
    unsafe {
        if RegQueryValueExW(
            hkey,
            wide.as_ptr(),
            std::ptr::null_mut(),
            &mut reg_type,
            std::ptr::null_mut(),
            &mut buf_size,
        ) != 0
            || buf_size < 2
            || (reg_type != REG_SZ && reg_type != REG_EXPAND_SZ)
        {
            return None;
        }
        let mut buf = vec![0u16; (buf_size as usize + 1) / 2];
        if RegQueryValueExW(
            hkey,
            wide.as_ptr(),
            std::ptr::null_mut(),
            &mut reg_type,
            buf.as_mut_ptr() as *mut u8,
            &mut buf_size,
        ) != 0
        {
            return None;
        }
        let text = String::from_utf16_lossy(&buf)
            .trim_matches('\0')
            .trim()
            .to_string();
        if text.is_empty() {
            None
        } else {
            Some(text)
        }
    }
}

#[cfg(target_os = "windows")]
fn discover_registry_apps() -> Vec<(String, String, Option<String>)> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegEnumKeyExW, RegOpenKeyExW, HKEY, HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE,
        KEY_READ, KEY_WOW64_32KEY, KEY_WOW64_64KEY,
    };

    let roots: [(HKEY, &str, u32); 3] = [
        (
            HKEY_LOCAL_MACHINE,
            r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",
            KEY_READ | KEY_WOW64_64KEY,
        ),
        (
            HKEY_LOCAL_MACHINE,
            r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",
            KEY_READ | KEY_WOW64_32KEY,
        ),
        (
            HKEY_CURRENT_USER,
            r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall",
            KEY_READ,
        ),
    ];

    let mut out = Vec::new();
    for (root, subkey, access) in roots {
        let wide_sub: Vec<u16> = OsStr::new(subkey)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let mut h_parent: HKEY = std::ptr::null_mut();
        unsafe {
            if RegOpenKeyExW(root, wide_sub.as_ptr(), 0, access, &mut h_parent) != 0 {
                continue;
            }
            let mut idx: u32 = 0;
            loop {
                let mut name_buf = [0u16; 256];
                let mut name_len = name_buf.len() as u32;
                let st = RegEnumKeyExW(
                    h_parent,
                    idx,
                    name_buf.as_mut_ptr(),
                    &mut name_len,
                    std::ptr::null_mut(),
                    std::ptr::null_mut(),
                    std::ptr::null_mut(),
                    std::ptr::null_mut(),
                );
                if st != 0 {
                    break;
                }
                idx += 1;

                let mut h_child: HKEY = std::ptr::null_mut();
                if RegOpenKeyExW(h_parent, name_buf.as_ptr(), 0, access, &mut h_child) != 0 {
                    continue;
                }

                let display_name = read_reg_sz(h_child, "DisplayName");
                let display_icon = read_reg_sz(h_child, "DisplayIcon");
                let install_loc = read_reg_sz(h_child, "InstallLocation");
                RegCloseKey(h_child);

                let exe_path = display_icon
                    .as_deref()
                    .and_then(clean_exe_path)
                    .or_else(|| {
                        install_loc.as_deref().and_then(|dir| {
                            let entries = std::fs::read_dir(dir).ok()?;
                            for entry in entries.flatten() {
                                let p = entry.path();
                                if p.extension()
                                    .and_then(|e| e.to_str())
                                    .map(|e| e.eq_ignore_ascii_case("exe"))
                                    .unwrap_or(false)
                                {
                                    if let Some(fname) = p.file_name().and_then(|s| s.to_str()) {
                                        if !is_system_noise(fname) {
                                            return Some(p.to_string_lossy().to_string());
                                        }
                                    }
                                }
                            }
                            None
                        })
                    });

                let resolved_path = exe_path
                    .as_deref()
                    .and_then(resolve_squirrel_or_real_exe)
                    .or(exe_path);

                if let Some(path) = resolved_path {
                    if let Some(file_name) = Path::new(&path).file_name().and_then(|s| s.to_str()) {
                        if !is_system_noise(file_name) {
                            let friendly =
                                resolve_win32_version_name(&path).or(display_name);
                            out.push((file_name.to_string(), path, friendly));
                        }
                    }
                }
            }
            RegCloseKey(h_parent);
        }
    }
    out
}

#[cfg(target_os = "windows")]
fn resolve_squirrel_or_real_exe(exe_path: &str) -> Option<String> {
    let path = Path::new(exe_path);
    let fname = path.file_name().and_then(|s| s.to_str())?.to_lowercase();
    if fname != "update.exe" && fname != "squirrel.exe" {
        return Some(exe_path.to_string());
    }
    let parent = path.parent()?;
    let mut app_dirs: Vec<std::path::PathBuf> = std::fs::read_dir(parent)
        .ok()?
        .flatten()
        .map(|e| e.path())
        .filter(|p| {
            p.is_dir()
                && p.file_name()
                    .and_then(|s| s.to_str())
                    .map(|n| n.to_lowercase().starts_with("app-"))
                    .unwrap_or(false)
        })
        .collect();
    app_dirs.sort_by(|a, b| b.cmp(a));
    for dir in app_dirs {
        if let Ok(entries) = std::fs::read_dir(&dir) {
            for entry in entries.flatten() {
                let cand = entry.path();
                if cand
                    .extension()
                    .and_then(|e| e.to_str())
                    .map(|e| e.eq_ignore_ascii_case("exe"))
                    .unwrap_or(false)
                {
                    if let Some(cand_name) = cand.file_name().and_then(|s| s.to_str()) {
                        let low = cand_name.to_lowercase();
                        if low != "update.exe" && low != "squirrel.exe" && !is_system_noise(cand_name) {
                            return Some(cand.to_string_lossy().to_string());
                        }
                    }
                }
            }
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn parse_lnk_target_exe(lnk_path: &Path) -> Option<String> {
    let bytes = std::fs::read(lnk_path).ok()?;
    // Search UTF-16LE and ASCII strings for a valid existing `.exe` path (fast, zero-COM, AV-safe)
    let mut best: Option<String> = None;

    // 1. Scan ASCII runs
    let mut start = 0;
    while start < bytes.len() {
        if bytes[start].is_ascii_alphabetic()
            && start + 2 < bytes.len()
            && bytes[start + 1] == b':'
            && bytes[start + 2] == b'\\'
        {
            let mut end = start;
            while end < bytes.len() && bytes[end] >= 0x20 && bytes[end] <= 0x7e {
                end += 1;
            }
            if let Ok(s) = std::str::from_utf8(&bytes[start..end]) {
                if let Some(idx) = s.to_lowercase().find(".exe") {
                    let cand = &s[..idx + 4];
                    if Path::new(cand).exists() {
                        best = Some(cand.to_string());
                        break;
                    }
                }
            }
            start = end;
        } else {
            start += 1;
        }
    }

    if best.is_some() {
        return best;
    }

    // 2. Scan UTF-16LE runs for `<Drive>:\...\.exe`
    if bytes.len() >= 12 {
        let mut i = 0;
        while i + 6 < bytes.len() {
            if bytes[i].is_ascii_alphabetic()
                && bytes[i + 1] == 0
                && bytes[i + 2] == b':'
                && bytes[i + 3] == 0
                && bytes[i + 4] == b'\\'
                && bytes[i + 5] == 0
            {
                let mut units = Vec::new();
                let mut j = i;
                while j + 1 < bytes.len() {
                    let u = u16::from_le_bytes([bytes[j], bytes[j + 1]]);
                    if u < 0x20 || u == 0 {
                        break;
                    }
                    units.push(u);
                    j += 2;
                    if units.len() > 260 {
                        break;
                    }
                }
                let s = String::from_utf16_lossy(&units);
                if let Some(idx) = s.to_lowercase().find(".exe") {
                    let cand = &s[..idx + 4];
                    if Path::new(cand).exists() {
                        return Some(cand.to_string());
                    }
                }
                i = j;
            } else {
                i += 1;
            }
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn discover_start_menu_apps() -> Vec<(String, String, Option<String>)> {
    let mut dirs = Vec::new();
    if let Ok(pd) = std::env::var("ProgramData") {
        dirs.push(Path::new(&pd).join(r"Microsoft\Windows\Start Menu\Programs"));
    }
    if let Ok(ad) = std::env::var("APPDATA") {
        dirs.push(Path::new(&ad).join(r"Microsoft\Windows\Start Menu\Programs"));
    }

    let mut out = Vec::new();
    let mut stack = dirs;
    let mut visited_files = 0usize;
    while let Some(dir) = stack.pop() {
        if visited_files > 600 {
            break;
        }
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let p = entry.path();
            if p.is_dir() {
                stack.push(p);
                continue;
            }
            if !p
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("lnk"))
                .unwrap_or(false)
            {
                continue;
            }
            visited_files += 1;
            let shortcut_name = p
                .file_stem()
                .and_then(|s| s.to_str())
                .map(|s| s.trim().to_string());
            if let Some(ref sn) = shortcut_name {
                let low = sn.to_lowercase();
                if low.contains("uninstall") || low.contains("readme") || low.contains("help") {
                    continue;
                }
            }
            if let Some(raw_exe) = parse_lnk_target_exe(&p) {
                if let Some(target_exe) = resolve_squirrel_or_real_exe(&raw_exe) {
                    if let Some(file_name) =
                        Path::new(&target_exe).file_name().and_then(|s| s.to_str())
                    {
                        if !is_system_noise(file_name) {
                            let friendly =
                                resolve_win32_version_name(&target_exe).or(shortcut_name);
                            out.push((file_name.to_string(), target_exe, friendly));
                        }
                    }
                }
            }
        }
    }
    out
}

pub fn deduplicate_apps(
    candidates: Vec<(String, String, Option<String>, bool)>,
    extract_icons: bool,
) -> Vec<InstalledApp> {
    let mut map: HashMap<String, InstalledApp> = HashMap::new();

    for (exe_name, exe_path, friendly_opt, is_running) in candidates {
        if is_system_noise(&exe_name) {
            continue;
        }
        let id = canonical_exe_id(&exe_name);
        if id.is_empty() {
            continue;
        }

        let resolved_name = friendly_opt
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| humanize_exe_name(&exe_name));

        let category = categorize_app(&exe_name, &resolved_name).to_string();

        if let Some(existing) = map.get_mut(&id) {
            if is_running {
                existing.is_running = true;
            }
            if existing.exe_path.is_empty() && !exe_path.is_empty() {
                existing.exe_path = exe_path.clone();
            }
            if existing.icon_data_url.is_none() && extract_icons && !existing.exe_path.is_empty() {
                existing.icon_data_url = get_or_extract_icon_data_url(&existing.exe_path);
            }
            continue;
        }

        let icon_data_url = if extract_icons && !exe_path.is_empty() {
            get_or_extract_icon_data_url(&exe_path)
        } else {
            None
        };

        map.insert(
            id.clone(),
            InstalledApp {
                id,
                name: resolved_name,
                exe_name,
                exe_path,
                category,
                icon_data_url,
                is_running,
            },
        );
    }

    let mut list: Vec<InstalledApp> = map.into_values().collect();
    list.sort_by(|a, b| {
        b.is_running
            .cmp(&a.is_running)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    list
}

#[cfg(target_os = "windows")]
pub fn discover_user_apps_impl() -> Vec<InstalledApp> {
    let mut candidates: Vec<(String, String, Option<String>, bool)> = Vec::new();
    let mut running_exes: HashSet<String> = HashSet::new();

    // 1. Visible top-level user windows (guaranteed real interactive apps)
    for (exe, path, display) in discover_visible_window_apps() {
        running_exes.insert(canonical_exe_id(&exe));
        candidates.push((exe, path, display, true));
    }

    // 2. Installed apps from Registry Uninstall keys
    for (exe, path, display) in discover_registry_apps() {
        let is_run = running_exes.contains(&canonical_exe_id(&exe));
        candidates.push((exe, path, display, is_run));
    }

    // 3. Start Menu shortcuts (.lnk)
    for (exe, path, display) in discover_start_menu_apps() {
        let is_run = running_exes.contains(&canonical_exe_id(&exe));
        candidates.push((exe, path, display, is_run));
    }

    // 4. Mark any additional running processes that match discovered installed apps
    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let mut active_names = HashSet::new();
    for proc_info in sys.processes().values() {
        active_names.insert(canonical_exe_id(&proc_info.name().to_string_lossy()));
    }
    for item in &mut candidates {
        if active_names.contains(&canonical_exe_id(&item.0)) {
            item.3 = true;
        }
    }

    deduplicate_apps(candidates, true)
}

#[cfg(not(target_os = "windows"))]
pub fn discover_user_apps_impl() -> Vec<InstalledApp> {
    // Clean non-Windows stub: inspect running non-noise user binaries without Windows APIs
    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let mut candidates = Vec::new();
    let mut seen = HashSet::new();
    for proc_info in sys.processes().values() {
        let name = proc_info.name().to_string_lossy().to_string();
        if is_system_noise(&name) {
            continue;
        }
        let id = canonical_exe_id(&name);
        if seen.insert(id) {
            let exe_path = proc_info
                .exe()
                .map(|p| p.to_string_lossy().to_string())
                .unwrap_or_default();
            candidates.push((name, exe_path, None, true));
        }
    }
    deduplicate_apps(candidates, false)
}

#[tauri::command]
pub fn discover_user_apps() -> Vec<InstalledApp> {
    discover_user_apps_impl()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn filters_windows_os_and_helper_noise() {
        assert!(is_system_noise("svchost.exe"));
        assert!(is_system_noise("RuntimeBroker.exe"));
        assert!(is_system_noise("msedgewebview2.exe"));
        assert!(is_system_noise("SearchHost.exe"));
        assert!(is_system_noise("explorer.exe"));
        assert!(is_system_noise("parry-desktop.exe"));
        assert!(!is_system_noise("Discord.exe"));
        assert!(!is_system_noise("chrome.exe"));
        assert!(!is_system_noise("Spotify.exe"));
        assert!(!is_system_noise("Code.exe"));
    }

    #[test]
    fn deduplicates_multiple_subprocesses_into_single_human_app() {
        let apps = deduplicate_apps(
            vec![
                (
                    "chrome.exe".into(),
                    r"C:\Program Files\Google\Chrome\Application\chrome.exe".into(),
                    Some("Google Chrome".into()),
                    true,
                ),
                (
                    "CHROME.EXE".into(),
                    r"C:\Program Files\Google\Chrome\Application\chrome.exe".into(),
                    None,
                    true,
                ),
                (
                    "Discord.exe".into(),
                    r"C:\Users\me\AppData\Local\Discord\Discord.exe".into(),
                    Some("Discord".into()),
                    false,
                ),
                (
                    "svchost.exe".into(),
                    r"C:\Windows\System32\svchost.exe".into(),
                    None,
                    true,
                ),
            ],
            false,
        );
        assert_eq!(apps.len(), 2);
        assert_eq!(apps[0].id, "chrome.exe");
        assert_eq!(apps[0].name, "Google Chrome");
        assert_eq!(apps[0].category, "Browsers");
        assert!(apps[0].is_running);
        assert_eq!(apps[1].id, "discord.exe");
        assert_eq!(apps[1].category, "Social & Chat");
        assert!(!apps[1].is_running);
    }

    #[test]
    fn categorizes_common_apps_accurately() {
        assert_eq!(categorize_app("chrome.exe", "Google Chrome"), "Browsers");
        assert_eq!(categorize_app("Discord.exe", "Discord"), "Social & Chat");
        assert_eq!(categorize_app("Steam.exe", "Steam"), "Gaming");
        assert_eq!(categorize_app("Spotify.exe", "Spotify"), "Media");
        assert_eq!(categorize_app("Code.exe", "Visual Studio Code"), "Productivity");
        assert_eq!(categorize_app("customtool.exe", "Custom Tool"), "Other");
    }
}
