use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};

static ICON_MEM_CACHE: OnceLock<Mutex<HashMap<String, Option<String>>>> = OnceLock::new();

fn mem_cache() -> &'static Mutex<HashMap<String, Option<String>>> {
    ICON_MEM_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn app_data_dir() -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        if let Ok(local) = std::env::var("LOCALAPPDATA") {
            let p = PathBuf::from(local).join("PARRY");
            let _ = fs::create_dir_all(&p);
            return p;
        }
    }
    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .unwrap_or_else(|_| ".".to_string());
    let p = PathBuf::from(home).join(".parry");
    let _ = fs::create_dir_all(&p);
    p
}

pub fn icon_cache_dir() -> PathBuf {
    let dir = app_data_dir().join("icon-cache");
    let _ = fs::create_dir_all(&dir);
    dir
}

pub fn hash_path_key(path: &str) -> String {
    let mut hash: u64 = 0xcbf29ce484222325;
    for b in path.trim().to_lowercase().as_bytes() {
        hash ^= *b as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{:016x}", hash)
}

#[cfg_attr(not(target_os = "windows"), allow(dead_code))]
fn encode_rgba_to_png(width: u32, height: u32, rgba: &[u8]) -> Option<Vec<u8>> {
    use image::codecs::png::PngEncoder;
    use image::{ExtendedColorType, ImageEncoder};

    if width == 0 || height == 0 || rgba.len() != (width as usize * height as usize * 4) {
        return None;
    }
    let mut out = Vec::new();
    let encoder = PngEncoder::new(&mut out);
    encoder
        .write_image(rgba, width, height, ExtendedColorType::Rgba8)
        .ok()?;
    Some(out)
}

pub fn get_or_extract_icon_data_url(exe_path: &str) -> Option<String> {
    let trimmed = exe_path.trim().trim_matches('"');
    if trimmed.is_empty() {
        return None;
    }
    let key = hash_path_key(trimmed);

    if let Ok(guard) = mem_cache().lock() {
        if let Some(cached) = guard.get(&key) {
            return cached.clone();
        }
    }

    let disk_path = icon_cache_dir().join(format!("{}.png", key));
    if let Ok(bytes) = fs::read(&disk_path) {
        if bytes.len() > 8 {
            let data_url = format!("data:image/png;base64,{}", BASE64.encode(&bytes));
            if let Ok(mut guard) = mem_cache().lock() {
                guard.insert(key, Some(data_url.clone()));
            }
            return Some(data_url);
        }
    }

    let extracted = extract_icon_png_bytes(Path::new(trimmed));
    let result = extracted.map(|png_bytes| {
        let tmp_path = disk_path.with_extension("tmp");
        if fs::write(&tmp_path, &png_bytes).is_ok() {
            let _ = fs::rename(&tmp_path, &disk_path);
        }
        format!("data:image/png;base64,{}", BASE64.encode(&png_bytes))
    });

    if let Ok(mut guard) = mem_cache().lock() {
        guard.insert(key, result.clone());
    }
    result
}

#[cfg(target_os = "windows")]
fn extract_icon_png_bytes(path: &Path) -> Option<Vec<u8>> {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows_sys::Win32::Graphics::Gdi::{
        DeleteObject, GetDC, GetDIBits, GetObjectW, ReleaseDC, BITMAP, BITMAPINFO,
        BITMAPINFOHEADER, BI_RGB, DIB_RGB_COLORS, HBITMAP, HDC, HGDIOBJ,
    };
    use windows_sys::Win32::System::Com::{
        CoInitializeEx, CoUninitialize, COINIT_APARTMENTTHREADED,
    };
    use windows_sys::Win32::UI::Shell::{
        ExtractIconExW, SHGetFileInfoW, SHFILEINFOW, SHGFI_ICON, SHGFI_LARGEICON,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        DestroyIcon, GetIconInfo, HICON, ICONINFO,
    };

    struct ComGuard(bool);
    impl Drop for ComGuard {
        fn drop(&mut self) {
            if self.0 {
                unsafe {
                    CoUninitialize();
                }
            }
        }
    }

    struct IconGuard(HICON);
    impl Drop for IconGuard {
        fn drop(&mut self) {
            if !self.0.is_null() {
                unsafe {
                    DestroyIcon(self.0);
                }
            }
        }
    }

    struct BitmapGuard(HBITMAP);
    impl Drop for BitmapGuard {
        fn drop(&mut self) {
            if !self.0.is_null() {
                unsafe {
                    DeleteObject(self.0 as HGDIOBJ);
                }
            }
        }
    }

    struct DcGuard(HDC);
    impl Drop for DcGuard {
        fn drop(&mut self) {
            if !self.0.is_null() {
                unsafe {
                    ReleaseDC(std::ptr::null_mut(), self.0);
                }
            }
        }
    }

    let wide: Vec<u16> = OsStr::new(path)
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();

    unsafe {
        let hr = CoInitializeEx(std::ptr::null(), COINIT_APARTMENTTHREADED as u32);
        let _com_guard = ComGuard(hr == 0 || hr == 1);

        let mut shfi: SHFILEINFOW = std::mem::zeroed();
        let res = SHGetFileInfoW(
            wide.as_ptr(),
            0,
            &mut shfi,
            std::mem::size_of::<SHFILEINFOW>() as u32,
            SHGFI_ICON | SHGFI_LARGEICON,
        );

        let mut hicon: HICON = if res != 0 { shfi.hIcon } else { std::ptr::null_mut() };

        if hicon.is_null() {
            let mut large: HICON = std::ptr::null_mut();
            let count = ExtractIconExW(wide.as_ptr(), 0, &mut large, std::ptr::null_mut(), 1);
            if count > 0 && !large.is_null() {
                hicon = large;
            }
        }

        if hicon.is_null() {
            return None;
        }
        let _icon_guard = IconGuard(hicon);

        let mut icon_info: ICONINFO = std::mem::zeroed();
        if GetIconInfo(hicon, &mut icon_info) == 0 {
            return None;
        }
        let _color_guard = BitmapGuard(icon_info.hbmColor);
        let _mask_guard = BitmapGuard(icon_info.hbmMask);

        let target_bm = if !icon_info.hbmColor.is_null() {
            icon_info.hbmColor
        } else {
            return None;
        };

        let mut bmp: BITMAP = std::mem::zeroed();
        if GetObjectW(
            target_bm as HGDIOBJ,
            std::mem::size_of::<BITMAP>() as i32,
            &mut bmp as *mut BITMAP as *mut core::ffi::c_void,
        ) == 0
        {
            return None;
        }

        let width = bmp.bmWidth.unsigned_abs();
        let height = bmp.bmHeight.unsigned_abs();
        if width == 0 || height == 0 || width > 512 || height > 512 {
            return None;
        }

        let hdc = GetDC(std::ptr::null_mut());
        if hdc.is_null() {
            return None;
        }
        let _dc_guard = DcGuard(hdc);

        let mut bmi: BITMAPINFO = std::mem::zeroed();
        bmi.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
        bmi.bmiHeader.biWidth = width as i32;
        bmi.bmiHeader.biHeight = -(height as i32); // top-down DIB
        bmi.bmiHeader.biPlanes = 1;
        bmi.bmiHeader.biBitCount = 32;
        bmi.bmiHeader.biCompression = BI_RGB;

        let mut bgra = vec![0u8; (width as usize) * (height as usize) * 4];
        let lines = GetDIBits(
            hdc,
            target_bm,
            0,
            height,
            bgra.as_mut_ptr() as *mut core::ffi::c_void,
            &mut bmi,
            DIB_RGB_COLORS,
        );
        if lines == 0 {
            return None;
        }

        // Convert BGRA -> RGBA and check if alpha channel is all zero (legacy icons)
        let mut any_alpha = false;
        let mut rgba = vec![0u8; bgra.len()];
        for i in (0..bgra.len()).step_by(4) {
            rgba[i] = bgra[i + 2];
            rgba[i + 1] = bgra[i + 1];
            rgba[i + 2] = bgra[i];
            let a = bgra[i + 3];
            if a != 0 {
                any_alpha = true;
            }
            rgba[i + 3] = a;
        }

        if !any_alpha {
            // Apply mask bitmap if available, otherwise mark non-black pixels opaque
            if !icon_info.hbmMask.is_null() {
                let mut mask_bgra = vec![0u8; bgra.len()];
                let mask_lines = GetDIBits(
                    hdc,
                    icon_info.hbmMask,
                    0,
                    height,
                    mask_bgra.as_mut_ptr() as *mut core::ffi::c_void,
                    &mut bmi,
                    DIB_RGB_COLORS,
                );
                if mask_lines > 0 {
                    for i in (0..rgba.len()).step_by(4) {
                        let mask_val = mask_bgra[i];
                        rgba[i + 3] = if mask_val == 0 { 255 } else { 0 };
                    }
                } else {
                    for i in (0..rgba.len()).step_by(4) {
                        rgba[i + 3] = 255;
                    }
                }
            } else {
                for i in (0..rgba.len()).step_by(4) {
                    rgba[i + 3] = 255;
                }
            }
        }

        encode_rgba_to_png(width, height, &rgba)
    }
}

#[cfg(not(target_os = "windows"))]
fn extract_icon_png_bytes(_path: &Path) -> Option<Vec<u8>> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn icon_hash_is_case_insensitive_and_stable() {
        let a = hash_path_key(r"C:\Program Files\Discord\Discord.exe");
        let b = hash_path_key(r"c:\program files\discord\discord.exe");
        assert_eq!(a, b);
        assert_eq!(a.len(), 16);
    }

    #[test]
    fn png_encoder_produces_valid_png_signature() {
        let rgba = vec![
            91, 124, 250, 255, 52, 199, 143, 255, 229, 107, 111, 255, 255, 255, 255, 255,
        ];
        let png = encode_rgba_to_png(2, 2, &rgba).expect("should encode 2x2 RGBA PNG");
        assert!(png.starts_with(&[137, 80, 78, 71, 13, 10, 26, 10]));
    }
}
