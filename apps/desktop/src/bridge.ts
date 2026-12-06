import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type {
  BrowserAuthCallbackPayload,
  ForegroundWindowInfo,
  ProcessEntry,
} from '@parry/shared';

export const DESKTOP_APP_VERSION = '0.2.0';

export interface CapsuleStatePayload {
  active: boolean;
  title: string;
  remainingSec: number;
  paused: boolean;
}

export interface NativeHealthCheck {
  engine: string;
  os: string;
  arch: string;
  ready: boolean;
  appVersion: string;
  osVersion: string;
  totalMemoryMb: number;
  cpuCount: number;
}

export type NativeHealth = NativeHealthCheck;

export interface BrowserAuthStart {
  state: string;
  port: number;
  url: string;
}

export interface UpdateInfo {
  available: boolean;
  version: string;
  notes: string;
  install: (onProgress?: (pct: number) => void) => Promise<void>;
}

export function isNativeShell(): boolean {
  try {
    return (
      isTauri() ||
      typeof (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ !==
        'undefined'
    );
  } catch {
    return false;
  }
}

function detectFallbackOs(): { os: string; osVersion: string; arch: string } {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const platform = typeof navigator !== 'undefined' ? navigator.platform || '' : '';
  const arch = /arm64|aarch64/i.test(ua) ? 'aarch64' : 'x86_64';

  if (/Windows/i.test(ua) || /Win/i.test(platform)) {
    return {
      os: 'windows',
      osVersion: 'Windows 10 / 11',
      arch,
    };
  }
  if (/Mac/i.test(ua) || /Mac/i.test(platform)) {
    return {
      os: 'macos',
      osVersion: 'macOS',
      arch,
    };
  }
  if (/Linux/i.test(ua) || /Linux/i.test(platform)) {
    return {
      os: 'linux',
      osVersion: 'Linux',
      arch,
    };
  }
  return {
    os: platform || 'windows',
    osVersion: platform || 'Desktop Preview',
    arch,
  };
}

export async function nativeHealthCheck(): Promise<NativeHealthCheck> {
  if (isNativeShell()) {
    try {
      return await invoke<NativeHealthCheck>('native_health_check');
    } catch {
      // fall through to browser/preview fallback
    }
  }

  const info = detectFallbackOs();
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as unknown as { deviceMemory?: number; hardwareConcurrency?: number })
      : {};
  const totalMemoryMb =
    typeof nav.deviceMemory === 'number' && nav.deviceMemory > 0
      ? Math.round(nav.deviceMemory * 1024)
      : 8192;
  const cpuCount =
    typeof nav.hardwareConcurrency === 'number' && nav.hardwareConcurrency > 0
      ? nav.hardwareConcurrency
      : 4;

  return {
    engine: 'web-runtime',
    os: info.os,
    arch: info.arch,
    ready: true,
    appVersion: DESKTOP_APP_VERSION,
    osVersion: info.osVersion,
    totalMemoryMb,
    cpuCount,
  };
}

export async function startBrowserAuthFlow(
  authBaseUrl = 'https://parry-focus.web.app',
): Promise<BrowserAuthStart | null> {
  if (!isNativeShell()) return null;
  try {
    return await invoke<BrowserAuthStart>('start_browser_auth_flow', {
      authBaseUrl,
    });
  } catch {
    return null;
  }
}

export async function listenBrowserAuthCallback(
  handler: (payload: BrowserAuthCallbackPayload) => void,
): Promise<UnlistenFn | null> {
  if (!isNativeShell()) return null;
  try {
    return await listen<BrowserAuthCallbackPayload>('parry://auth-callback', (ev) => {
      handler(ev.payload);
    });
  } catch {
    return null;
  }
}

export async function scanNativeProcesses(blockedNames: string[]): Promise<ProcessEntry[]> {
  if (isNativeShell()) {
    return await invoke<ProcessEntry[]>('scan_processes', { blockedNames });
  }
  return [];
}

export async function pollForegroundWindow(
  blockedNames: string[],
  minimizeIfBlocked: boolean,
): Promise<ForegroundWindowInfo | null> {
  if (!isNativeShell()) return null;
  try {
    return await invoke<ForegroundWindowInfo | null>('poll_foreground_window', {
      blockedNames,
      minimizeIfBlocked,
    });
  } catch {
    return null;
  }
}

export async function setDeepFocusLock(locked: boolean): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await invoke('set_deep_focus_lock', { locked });
  } catch {
    // ignore
  }
}

export async function startMonotonicSession(durationSec: number): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await invoke('start_monotonic_session', { durationSec });
  } catch {
    // ignore
  }
}

export async function getMonotonicRemaining(): Promise<number | null> {
  if (!isNativeShell()) return null;
  try {
    return await invoke<number | null>('get_monotonic_remaining');
  } catch {
    return null;
  }
}

export async function clearMonotonicSession(): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await invoke('clear_monotonic_session');
  } catch {
    // ignore
  }
}

export async function updateTrayTooltip(text: string): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await invoke('update_tray_tooltip', { text });
  } catch {
    // ignore
  }
}

export async function setLaunchAtStartup(enabled: boolean): Promise<boolean> {
  if (!isNativeShell()) return enabled;
  try {
    return await invoke<boolean>('set_launch_at_startup', { enabled });
  } catch {
    return enabled;
  }
}

export async function sendDesktopNotification(title: string, body: string): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await invoke('send_desktop_notification', { title, body });
  } catch {
    // ignore
  }
}

export async function minimizeMainWindow(): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await getCurrentWindow().minimize();
  } catch {
    // ignore
  }
}

export async function toggleMaximizeMainWindow(): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await getCurrentWindow().toggleMaximize();
  } catch {
    // ignore
  }
}

export async function closeMainWindow(): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await getCurrentWindow().close();
  } catch {
    // ignore
  }
}

export async function detachNativeCapsule(state: CapsuleStatePayload): Promise<boolean> {
  if (isNativeShell()) {
    await invoke('detach_capsule', { state });
    return true;
  }
  return false;
}

export async function syncNativeCapsule(state: CapsuleStatePayload): Promise<void> {
  if (isNativeShell()) {
    try {
      await invoke('sync_capsule_state', { state });
    } catch {
      // ignore
    }
  }
}

export async function attachNativeWorkspace(): Promise<void> {
  if (isNativeShell()) {
    await invoke('attach_workspace');
  }
}

export async function listenCapsuleSync(
  handler: (payload: CapsuleStatePayload) => void,
): Promise<UnlistenFn | null> {
  if (!isNativeShell()) return null;
  try {
    return await listen<CapsuleStatePayload>('parry://capsule-sync', (ev) => {
      handler(ev.payload);
    });
  } catch {
    return null;
  }
}

export async function checkForNativeUpdate(): Promise<UpdateInfo | null> {
  if (!isNativeShell()) return null;
  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const { relaunch } = await import('@tauri-apps/plugin-process');
    const update = await check();
    if (!update) return null;
    return {
      available: true,
      version: update.version,
      notes: update.body || 'Calm focus and stability improvements.',
      install: async (onProgress) => {
        let downloaded = 0;
        let total = 0;
        await update.downloadAndInstall((event) => {
          if (event.event === 'Started') {
            total = event.data.contentLength || 0;
            onProgress?.(5);
          } else if (event.event === 'Progress') {
            downloaded += event.data.chunkLength;
            const pct = total > 0 ? Math.min(99, Math.round((downloaded / total) * 100)) : 50;
            onProgress?.(pct);
          } else if (event.event === 'Finished') {
            onProgress?.(100);
          }
        });
        await relaunch();
      },
    };
  } catch {
    return null;
  }
}
