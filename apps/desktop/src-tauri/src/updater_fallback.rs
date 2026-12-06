#![cfg_attr(not(target_os = "windows"), allow(dead_code))]

use crate::screentime::ScreenTimeState;
use crate::ParryRuntimeState;
use futures_util::StreamExt;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::io::Write;
use std::sync::atomic::Ordering;
use tauri::{AppHandle, Emitter, Manager};

const DEFAULT_SHA256_SUMS_URL: &str = "https://parry-focus.web.app/downloads/SHA256SUMS.txt";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateProgressEvent {
    pub phase: String,
    pub percent: u8,
    pub downloaded_bytes: u64,
    pub total_bytes: u64,
}

pub fn sanitize_version_tag(raw: &str) -> Result<String, String> {
    let trimmed = raw.trim().trim_start_matches(['v', 'V']);
    if trimmed.is_empty()
        || !trimmed
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '+')
    {
        return Err("Invalid target update version string.".to_string());
    }
    Ok(trimmed.to_string())
}

pub fn is_trusted_update_url(url: &str) -> bool {
    let Ok(parsed) = tauri::Url::parse(url) else {
        return false;
    };
    if parsed.scheme() != "https" {
        return false;
    }
    let Some(host) = parsed.host_str().map(|h| h.to_lowercase()) else {
        return false;
    };
    host == "parry-focus.web.app"
        || host == "github.com"
        || host == "release-assets.githubusercontent.com"
        || host.ends_with(".githubusercontent.com")
}

pub fn lookup_expected_sha256(sums_text: &str, file_name: &str) -> Option<String> {
    let target = file_name.trim().to_lowercase();
    for line in sums_text.lines() {
        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.len() >= 2 {
            let hash = parts[0].trim().to_lowercase();
            let candidate = parts[1].trim().trim_start_matches('*').to_lowercase();
            if candidate == target && hash.len() == 64 && hash.chars().all(|c| c.is_ascii_hexdigit()) {
                return Some(hash);
            }
        }
    }
    None
}

fn to_hex_lower(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{:02x}", b)).collect()
}

#[tauri::command]
pub async fn download_and_install_update(
    app: AppHandle,
    version: String,
    url: Option<String>,
) -> Result<(), String> {
    let clean_ver = sanitize_version_tag(&version)?;
    let installer_name = format!("PARRY_{}_x64-setup.exe", clean_ver);
    let download_url = match url {
        Some(u) if !u.trim().is_empty() => {
            if !is_trusted_update_url(u.trim()) {
                return Err("Untrusted update download host.".to_string());
            }
            u.trim().to_string()
        }
        _ => format!(
            "https://github.com/achala500/parry-launch/releases/download/v{}/{}",
            clean_ver, installer_name
        ),
    };

    #[allow(deprecated)]
    if rustls::crypto::CryptoProvider::get_default().is_none() {
        let _ = rustls::crypto::ring::default_provider().install_default();
    }

    let _ = app.emit(
        "parry://update-progress",
        UpdateProgressEvent {
            phase: "downloading".to_string(),
            percent: 2,
            downloaded_bytes: 0,
            total_bytes: 0,
        },
    );

    let client = reqwest::Client::builder()
        .user_agent("PARRY-Desktop-Updater/0.4.0")
        .build()
        .map_err(|e| format!("Failed to initialize HTTPS updater client: {e}"))?;

    let resp = client
        .get(&download_url)
        .send()
        .await
        .map_err(|e| format!("Update download request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!(
            "Update download returned HTTP {} for v{}.",
            resp.status(),
            clean_ver
        ));
    }

    let total_bytes = resp.content_length().unwrap_or(0);
    let mut downloaded_bytes: u64 = 0;
    let mut buffer = Vec::new();
    let mut hasher = Sha256::new();
    let mut last_pct: u8 = 2;

    let mut stream = resp.bytes_stream();
    while let Some(chunk_res) = stream.next().await {
        let chunk = chunk_res.map_err(|e| format!("Interrupted update download: {e}"))?;
        hasher.update(&chunk);
        downloaded_bytes += chunk.len() as u64;
        buffer.extend_from_slice(&chunk);

        let pct = if total_bytes > 0 {
            let ratio = (downloaded_bytes as f64 / total_bytes as f64).clamp(0.0, 1.0);
            (2.0 + ratio * 92.0).round() as u8
        } else {
            last_pct.saturating_add(4).min(90)
        };
        if pct > last_pct {
            last_pct = pct;
            let _ = app.emit(
                "parry://update-progress",
                UpdateProgressEvent {
                    phase: "downloading".to_string(),
                    percent: pct,
                    downloaded_bytes,
                    total_bytes,
                },
            );
        }
    }

    let _ = app.emit(
        "parry://update-progress",
        UpdateProgressEvent {
            phase: "verifying".to_string(),
            percent: 96,
            downloaded_bytes,
            total_bytes,
        },
    );

    let computed_sha256 = to_hex_lower(&hasher.finalize());
    if let Ok(sums_resp) = client.get(DEFAULT_SHA256_SUMS_URL).send().await {
        if sums_resp.status().is_success() {
            if let Ok(sums_text) = sums_resp.text().await {
                if let Some(expected_hash) = lookup_expected_sha256(&sums_text, &installer_name) {
                    if expected_hash != computed_sha256 {
                        return Err(format!(
                            "Installer checksum mismatch for {} (expected {}, got {}).",
                            installer_name, expected_hash, computed_sha256
                        ));
                    }
                }
            }
        }
    }

    let installer_path = std::env::temp_dir().join(&installer_name);
    {
        let mut f = std::fs::File::create(&installer_path)
            .map_err(|e| format!("Could not write installer to temp folder: {e}"))?;
        f.write_all(&buffer)
            .map_err(|e| format!("Failed saving installer binary: {e}"))?;
    }

    // Unlock Deep Focus and persist Screen Time before replacing executable
    let runtime = app.state::<ParryRuntimeState>();
    runtime.deep_focus_locked.store(false, Ordering::SeqCst);
    let screentime = app.state::<ScreenTimeState>();
    screentime.flush();

    let _ = app.emit(
        "parry://update-progress",
        UpdateProgressEvent {
            phase: "installing".to_string(),
            percent: 100,
            downloaded_bytes,
            total_bytes,
        },
    );

    launch_windows_installer_and_exit(&installer_path)
}

#[cfg(target_os = "windows")]
fn launch_windows_installer_and_exit(installer_path: &std::path::Path) -> Result<(), String> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOW;

    let to_wide = |s: &OsStr| -> Vec<u16> { s.encode_wide().chain(std::iter::once(0)).collect() };
    let verb = to_wide(OsStr::new("open"));
    let file = to_wide(installer_path.as_os_str());
    let params = to_wide(OsStr::new("/P /UPDATE /R"));

    let res = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            verb.as_ptr(),
            file.as_ptr(),
            params.as_ptr(),
            std::ptr::null(),
            SW_SHOW,
        )
    };
    if (res as isize) <= 32 {
        return Err(format!("Windows rejected installer launch (code {}).", res as isize));
    }

    std::thread::sleep(std::time::Duration::from_millis(250));
    std::process::exit(0);
}

#[cfg(not(target_os = "windows"))]
fn launch_windows_installer_and_exit(_installer_path: &std::path::Path) -> Result<(), String> {
    Err("Native Windows installer execution is only available on Windows.".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_version_and_trusted_urls() {
        assert_eq!(sanitize_version_tag("v0.4.0").unwrap(), "0.4.0");
        assert!(sanitize_version_tag("0.4.0; calc.exe").is_err());
        assert!(is_trusted_update_url(
            "https://github.com/achala500/parry-launch/releases/download/v0.4.0/PARRY_0.4.0_x64-setup.exe"
        ));
        assert!(is_trusted_update_url(
            "https://parry-focus.web.app/downloads/PARRY_0.4.0_x64-setup.exe"
        ));
        assert!(!is_trusted_update_url("http://parry-focus.web.app/setup.exe"));
        assert!(!is_trusted_update_url("https://evil.example.com/setup.exe"));
    }

    #[test]
    fn parses_sha256sums_correctly() {
        let sample = "b293078d8fbe08bd23571c63f7a7bd8569b3142d40a9a67c3deb98b0a271bafd  PARRY_0.4.0_x64-setup.exe\n";
        assert_eq!(
            lookup_expected_sha256(sample, "PARRY_0.4.0_x64-setup.exe").as_deref(),
            Some("b293078d8fbe08bd23571c63f7a7bd8569b3142d40a9a67c3deb98b0a271bafd")
        );
        assert!(lookup_expected_sha256(sample, "other.exe").is_none());
    }
}
