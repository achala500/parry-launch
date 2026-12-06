# PARRY Windows Code Signing, OTA & Microsoft Store Guide

This checklist covers everything required to ship trusted, zero-SmartScreen Windows 11 releases and automatic Ed25519 updates—even if `achala500/parry-launch` is switched to **Private**.

---

## 1. Generate the One-Time Tauri Ed25519 OTA Signing Key

Run once on your local machine:

```bash
npx tauri signer generate -w ~/.tauri/parry.key
```

1. Copy the contents of `~/.tauri/parry.key` into GitHub Repository Secret **`TAURI_SIGNING_PRIVATE_KEY`** (and its password into **`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`**).
2. Paste the generated public key string into `apps/desktop/src-tauri/tauri.conf.json` under `plugins.updater.pubkey`.
3. Every tagged release (`git tag v0.1.1 && git push origin v0.1.1`) now signs and publishes `latest.json` to `https://parry-focus.web.app/downloads/latest.json` (and GitHub Releases), pushing updates automatically to all installed Windows PCs.

---

## 2. Enable Authenticode Code Signing (Choose Option A or B)

`.github/workflows/build-desktop-windows.yml` automatically detects whichever signing mode is configured and signs `parry-desktop.exe`, `.msi`, and `-setup.exe` with SHA-256 + RFC-3161 timestamps.

### Option A — OV / EV Code Signing Certificate (`.pfx`)
Encode your certificate:
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("parry-cert.pfx")) | Set-Clipboard
```
Add GitHub Repository Secrets:
- `WINDOWS_CERTIFICATE_BASE64`
- `WINDOWS_CERTIFICATE_PASSWORD`

### Option B — Azure Artifact Signing (Recommended Cloud Signing)
Add GitHub Repository Secrets:
- `AZURE_CLIENT_ID`
- `AZURE_CLIENT_SECRET`
- `AZURE_TENANT_ID`
- `AZURE_SIGNING_ENDPOINT` (e.g., `https://eus.codesigning.azure.net`)
- `AZURE_SIGNING_ACCOUNT`
- `AZURE_SIGNING_PROFILE`

---

## 3. Zero-SmartScreen Launch via Microsoft Store (Free Worldwide)

Microsoft Store accepts Win32 `.msi` and `-setup.exe` installers directly and signs them with Microsoft's Store trust chain (instant zero-SmartScreen warning):

1. Open [Microsoft Partner Center](https://partner.microsoft.com/dashboard) -> **Windows & Xbox** -> **Create a new app** (`PARRY`).
2. Choose **MSI or EXE** package submission and paste the direct HTTPS installer URL (`https://parry-focus.web.app/downloads/PARRY_0.1.0_x64_en-US.msi`).
3. Provide the matching SHA-256 hash from `SHA256SUMS.txt` and submit for certification.

---

## 4. Windows Defender Developer Submission (Anti-False-Positive Hygiene)

Before announcing a major direct-download release:
1. Confirm zero UPX packers, zero kernel drivers, and authentic Win32 version metadata (`PARRY Focus Workspace`).
2. Submit the signed `.msi` and `-setup.exe` to [Microsoft Security Intelligence (Software Developer Portal)](https://www.microsoft.com/en-us/wdsi/filesubmission) as **Software developer** -> **Incorrectly detected / Pre-release verification**.

---

## 5. Switching the Repository to Private Safely

You can safely switch `achala500/parry-launch` to **Private** (`Settings -> Danger Zone -> Change visibility -> Private`):
- **Firebase Hosting (`parry-focus.web.app`)** remains publicly accessible.
- **GitHub Actions** (`deploy-firebase.yml` and `build-desktop-windows.yml`) continue running normally.
- **Desktop OTA Updates & `/admin` Release Monitor** read `https://parry-focus.web.app/downloads/latest.json` first, so installed Windows apps keep updating automatically with zero GitHub authentication required.
