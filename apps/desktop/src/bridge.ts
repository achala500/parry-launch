import { invoke, isTauri } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type {
  BrowserAuthCallbackPayload,
  EnforcementPolicy,
  FocusSchedule,
  ForegroundWindowInfo,
  InstalledApp,
  InterceptionEvent,
  ProcessEntry,
  ScreenTimeSummary,
} from '@parry/shared';

export const DESKTOP_APP_VERSION = '0.4.0';

export function compareSemverStrings(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export interface UpdateProgressEvent {
  phase: 'downloading' | 'verifying' | 'installing';
  percent: number;
  downloadedBytes: number;
  totalBytes: number;
}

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

export interface ShieldEnforcementPayload {
  active: boolean;
  paused: boolean;
  blockedExes: string[];
  blockedTitleKeywords: string[];
  alwaysAllowedExes: string[];
  difficulty: string;
  sessionTitle: string;
  remainingSec: number;
  nextCooldownMin: number;
  schedules: Array<{
    id: string;
    label: string;
    days: number[];
    startTime: string;
    durationMin: number;
    policyId: string;
    enabled: boolean;
  }>;
  policies: Array<{
    id: string;
    difficulty: string;
    blockedExes: string[];
    blockedTitleKeywords: string[];
    alwaysAllowedExes: string[];
  }>;
}

export const ESSENTIAL_ALWAYS_ALLOWED_INFO: Array<{
  id: string;
  name: string;
  exeName: string;
}> = [
  { id: 'systemsettings.exe', name: 'Windows Settings', exeName: 'SystemSettings.exe' },
  { id: 'calculatorapp.exe', name: 'Calculator', exeName: 'CalculatorApp.exe' },
  { id: 'phoneexperiencehost.exe', name: 'Phone Link', exeName: 'PhoneExperienceHost.exe' },
  { id: 'sechealthui.exe', name: 'Windows Security', exeName: 'SecHealthUI.exe' },
  { id: 'taskmgr.exe', name: 'Task Manager', exeName: 'Taskmgr.exe' },
];

const PREVIEW_SAMPLE_APPS: InstalledApp[] = [
  {
    id: 'chrome.exe',
    name: 'Google Chrome',
    exeName: 'chrome.exe',
    exePath: '',
    category: 'Browsers',
    iconDataUrl: null,
    isRunning: true,
  },
  {
    id: 'discord.exe',
    name: 'Discord',
    exeName: 'Discord.exe',
    exePath: '',
    category: 'Social & Chat',
    iconDataUrl: null,
    isRunning: true,
  },
  {
    id: 'spotify.exe',
    name: 'Spotify',
    exeName: 'Spotify.exe',
    exePath: '',
    category: 'Media',
    iconDataUrl: null,
    isRunning: false,
  },
  {
    id: 'steam.exe',
    name: 'Steam',
    exeName: 'Steam.exe',
    exePath: '',
    category: 'Gaming',
    iconDataUrl: null,
    isRunning: false,
  },
  {
    id: 'code.exe',
    name: 'Visual Studio Code',
    exeName: 'Code.exe',
    exePath: '',
    category: 'Productivity',
    iconDataUrl: null,
    isRunning: true,
  },
  {
    id: 'notion.exe',
    name: 'Notion',
    exeName: 'Notion.exe',
    exePath: '',
    category: 'Productivity',
    iconDataUrl: null,
    isRunning: false,
  },
  {
    id: 'telegram.exe',
    name: 'Telegram',
    exeName: 'Telegram.exe',
    exePath: '',
    category: 'Social & Chat',
    iconDataUrl: null,
    isRunning: false,
  },
  {
    id: 'vlc.exe',
    name: 'VLC Media Player',
    exeName: 'vlc.exe',
    exePath: '',
    category: 'Media',
    iconDataUrl: null,
    isRunning: false,
  },
];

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
    return { os: 'windows', osVersion: 'Windows 10 / 11', arch };
  }
  if (/Mac/i.test(ua) || /Mac/i.test(platform)) {
    return { os: 'macos', osVersion: 'macOS', arch };
  }
  if (/Linux/i.test(ua) || /Linux/i.test(platform)) {
    return { os: 'linux', osVersion: 'Linux', arch };
  }
  return { os: platform || 'windows', osVersion: platform || 'Desktop', arch };
}

export async function nativeHealthCheck(): Promise<NativeHealthCheck> {
  if (isNativeShell()) {
    try {
      return await invoke<NativeHealthCheck>('native_health_check');
    } catch {
      // fall through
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

export async function discoverUserApps(): Promise<InstalledApp[]> {
  if (isNativeShell()) {
    try {
      const list = await invoke<InstalledApp[]>('discover_user_apps');
      if (Array.isArray(list)) return list;
    } catch {
      // fall through
    }
  }
  return PREVIEW_SAMPLE_APPS;
}

export function buildEnforcementPayload(params: {
  active: boolean;
  paused: boolean;
  activePolicy: EnforcementPolicy | null;
  policies: EnforcementPolicy[];
  schedules: FocusSchedule[];
  sessionTitle: string;
  remainingSec: number;
  nextCooldownMin: number;
}): ShieldEnforcementPayload {
  return {
    active: params.active,
    paused: params.paused,
    blockedExes: params.activePolicy?.blockedProcesses ?? [],
    blockedTitleKeywords: params.activePolicy?.blockedTitleKeywords ?? [],
    alwaysAllowedExes: params.activePolicy?.alwaysAllowedExes ?? [],
    difficulty: params.activePolicy?.difficulty ?? 'timeout',
    sessionTitle: params.sessionTitle,
    remainingSec: params.remainingSec,
    nextCooldownMin: params.nextCooldownMin,
    schedules: params.schedules.map((s) => ({
      id: s.id,
      label: s.label,
      days: s.days,
      startTime: s.startTime,
      durationMin: s.durationMin,
      policyId: s.policyId,
      enabled: s.enabled,
    })),
    policies: params.policies.map((p) => ({
      id: p.id,
      difficulty: p.difficulty,
      blockedExes: p.blockedProcesses,
      blockedTitleKeywords: p.blockedTitleKeywords ?? [],
      alwaysAllowedExes: p.alwaysAllowedExes ?? [],
    })),
  };
}

export async function configureShieldEnforcement(
  payload: ShieldEnforcementPayload,
): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await invoke('configure_shield_enforcement', { config: payload });
  } catch {
    // ignore outside native shell
  }
}

export async function dismissShieldOverlay(): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await invoke('dismiss_shield_overlay');
  } catch {
    // ignore
  }
}

export async function snoozeShieldEnforcement(minutes: number): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await invoke('snooze_shield_enforcement', { minutes });
  } catch {
    // ignore
  }
}

export async function triggerEmergencyOverride(): Promise<void> {
  if (!isNativeShell()) return;
  try {
    await invoke('trigger_emergency_override');
  } catch {
    // ignore
  }
}

export interface EngineDiagnostics {
  platform: string;
  arch: string;
  appVersion: string;
  nativeReady: boolean;
  shieldEnforcing: boolean;
  shieldSnoozed: boolean;
  deepFocusLocked: boolean;
  blockedAppsCount: number;
  blockedKeywordsCount: number;
  alwaysAllowedCount: number;
  schedulesEnabledCount: number;
  todayScreenTimeSec: number;
  todayPickups: number;
  lastInterceptionApp: string | null;
  lastInterceptionAt: string | null;
}

export async function getEngineDiagnostics(fallback?: {
  shieldEnforcing?: boolean;
  blockedAppsCount?: number;
  blockedKeywordsCount?: number;
  alwaysAllowedCount?: number;
  schedulesEnabledCount?: number;
}): Promise<EngineDiagnostics> {
  if (isNativeShell()) {
    try {
      return await invoke<EngineDiagnostics>('get_engine_diagnostics');
    } catch {
      // fall through
    }
  }
  const info = detectFallbackOs();
  return {
    platform: info.os,
    arch: info.arch,
    appVersion: DESKTOP_APP_VERSION,
    nativeReady: false,
    shieldEnforcing: Boolean(fallback?.shieldEnforcing),
    shieldSnoozed: false,
    deepFocusLocked: false,
    blockedAppsCount: fallback?.blockedAppsCount ?? 0,
    blockedKeywordsCount: fallback?.blockedKeywordsCount ?? 0,
    alwaysAllowedCount: fallback?.alwaysAllowedCount ?? 0,
    schedulesEnabledCount: fallback?.schedulesEnabledCount ?? 0,
    todayScreenTimeSec: 0,
    todayPickups: 0,
    lastInterceptionApp: null,
    lastInterceptionAt: null,
  };
}

export async function testShieldInterception(appName?: string): Promise<InterceptionEvent | null> {
  if (isNativeShell()) {
    try {
      return await invoke<InterceptionEvent>('test_shield_interception', { appName });
    } catch {
      // fall through
    }
  }
  return {
    appId: 'diagnostic-preview',
    appName: appName || 'Shield Diagnostic Preview',
    exeName: 'diagnostic-preview.exe',
    iconDataUrl: null,
    windowTitle: appName || 'Shield Diagnostic Preview',
    difficulty: 'timeout',
    remainingSec: 1500,
    nextCooldownMin: 15,
    timestamp: new Date().toISOString(),
  };
}

export async function getLatestInterception(): Promise<InterceptionEvent | null> {
  if (isNativeShell()) {
    try {
      return await invoke<InterceptionEvent | null>('get_latest_interception');
    } catch {
      // ignore
    }
  }
  try {
    const raw = localStorage.getItem('parry_latest_interception');
    if (raw) return JSON.parse(raw) as InterceptionEvent;
  } catch {
    // ignore
  }
  return null;
}

export async function listenInterceptions(
  handler: (event: InterceptionEvent) => void,
): Promise<UnlistenFn | null> {
  if (!isNativeShell()) return null;
  try {
    return await listen<InterceptionEvent>('parry://interception', (ev) => {
      try {
        localStorage.setItem('parry_latest_interception', JSON.stringify(ev.payload));
      } catch {
        // ignore
      }
      handler(ev.payload);
    });
  } catch {
    return null;
  }
}

export async function listenEmergencyOverride(handler: () => void): Promise<UnlistenFn | null> {
  if (!isNativeShell()) return null;
  try {
    return await listen<boolean>('parry://emergency-override', () => handler());
  } catch {
    return null;
  }
}

export async function getScreenTimeSummary(
  range: 'today' | '7d' | '30d',
): Promise<ScreenTimeSummary> {
  if (isNativeShell()) {
    try {
      return await invoke<ScreenTimeSummary>('get_screen_time_summary', { range });
    } catch {
      // fall through
    }
  }

  const buckets =
    range === 'today'
      ? Array.from({ length: 24 }, (_, h) => ({
          label: `${String(h).padStart(2, '0')}:00`,
          focusedSec: 0,
          productiveSec: 0,
          neutralSec: 0,
          distractingSec: 0,
          totalSec: 0,
        }))
      : Array.from({ length: range === '7d' ? 7 : 30 }, (_, i) => {
          const d = new Date();
          d.setDate(d.getDate() - ((range === '7d' ? 6 : 29) - i));
          return {
            label: d.toLocaleDateString('en-US', range === '7d' ? { weekday: 'short' } : { month: 'numeric', day: 'numeric' }),
            focusedSec: 0,
            productiveSec: 0,
            neutralSec: 0,
            distractingSec: 0,
            totalSec: 0,
          };
        });

  return {
    range,
    totalSeconds: 0,
    dailyAverageSeconds: 0,
    deltaPercent: null,
    focusScore: 0,
    pickups: 0,
    categories: {
      focusedSec: 0,
      productiveSec: 0,
      neutralSec: 0,
      distractingSec: 0,
    },
    buckets,
    topApps: [],
    trackingActive: true,
    hasData: false,
  };
}

export async function startBrowserAuthFlow(
  authBaseUrl = 'https://parry-focus.web.app',
): Promise<BrowserAuthStart | null> {
  if (!isNativeShell()) return null;
  try {
    return await invoke<BrowserAuthStart>('start_browser_auth_flow', { authBaseUrl });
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

export async function openExternalInstallerUrl(url: string): Promise<void> {
  if (isNativeShell()) {
    try {
      await invoke('plugin:opener|open_url', { url });
      return;
    } catch {
      // fall through
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function listenUpdateProgress(
  handler: (payload: UpdateProgressEvent) => void,
): Promise<UnlistenFn | null> {
  if (!isNativeShell()) return null;
  try {
    return await listen<UpdateProgressEvent>('parry://update-progress', (ev) => {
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
    if (!update || compareSemverStrings(update.version, DESKTOP_APP_VERSION) <= 0) {
      return null;
    }
    return {
      available: true,
      version: update.version,
      notes: update.body || 'Calm focus, Shield Overlay, and Screen Time improvements.',
      install: async (onProgress) => {
        try {
          await invoke('prepare_for_update_restart');
        } catch {
          // ignore
        }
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

export async function installUpdateResilient(params: {
  version: string;
  nativeUpdate: UpdateInfo | null;
  onProgress: (pct: number, phase: UpdateProgressEvent['phase']) => void;
}): Promise<void> {
  const { version, nativeUpdate, onProgress } = params;
  await setDeepFocusLock(false);

  if (!isNativeShell()) {
    onProgress(15, 'downloading');
    await new Promise((r) => window.setTimeout(r, 220));
    onProgress(65, 'downloading');
    await new Promise((r) => window.setTimeout(r, 220));
    onProgress(95, 'verifying');
    await new Promise((r) => window.setTimeout(r, 180));
    onProgress(100, 'installing');
    await openExternalInstallerUrl(
      `https://github.com/achala500/parry-launch/releases/download/v${version}/PARRY_${version}_x64-setup.exe`,
    );
    return;
  }

  try {
    await invoke('prepare_for_update_restart');
  } catch {
    // ignore
  }

  if (nativeUpdate && compareSemverStrings(nativeUpdate.version, DESKTOP_APP_VERSION) > 0) {
    try {
      await nativeUpdate.install((pct) => {
        onProgress(pct, pct >= 100 ? 'installing' : pct >= 96 ? 'verifying' : 'downloading');
      });
      return;
    } catch {
      // Fallback to verified SHA-256 direct NSIS download & silent restart below
    }
  }

  const unlisten = await listenUpdateProgress((ev) => {
    onProgress(ev.percent, ev.phase);
  });
  try {
    await invoke('download_and_install_update', { version, url: null });
  } finally {
    unlisten?.();
  }
}
