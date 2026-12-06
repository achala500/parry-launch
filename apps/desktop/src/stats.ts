import type {
  AccentPreset,
  EnforcementPolicy,
  FeedbackDiagnostics,
  FeedbackUserStats,
  FocusSchedule,
  FocusSession,
  Locale,
  PlanTier,
  SyncQueueState,
  ThemeMode,
} from '@parry/shared';
import { DESKTOP_APP_VERSION, nativeHealthCheck } from './bridge';

export interface DesktopErrorEntry {
  timestamp: string;
  source: string;
  message: string;
}

const MAX_ERRORS = 12;
const ERROR_BUFFER_KEY = 'parry_desktop_errors_v1';
let memoryErrorBuffer: DesktopErrorEntry[] = [];

function sanitizeErrorSource(raw: string): string {
  const cleaned = String(raw || 'app')
    .replace(/https?:\/\/\S+|file:\/\/\S+|parry:\/\/\S+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || 'app').slice(0, 48);
}

function sanitizeErrorMessage(raw: string): string {
  const cleaned = String(raw || 'Unexpected issue')
    // Strip URLs, file paths, and emails so zero user titles/URLs/PII enter diagnostics
    .replace(/https?:\/\/\S+|file:\/\/\S+|parry:\/\/\S+/gi, '[url]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/[A-Za-z]:\\[^\s"']+/g, '[path]')
    .replace(/\/home\/[^\s"']+|\/Users\/[^\s"']+/g, '[path]')
    .replace(/\s+/g, ' ')
    .trim();
  return (cleaned || 'Unexpected issue').slice(0, 180);
}

function readPersistedErrors(): DesktopErrorEntry[] {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(ERROR_BUFFER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed
            .filter(
              (item): item is DesktopErrorEntry =>
                Boolean(item) &&
                typeof item.timestamp === 'string' &&
                typeof item.source === 'string' &&
                typeof item.message === 'string',
            )
            .slice(0, MAX_ERRORS);
        }
      }
      return [];
    }
  } catch {
    // fallback to in-memory buffer
  }
  return memoryErrorBuffer.slice(0, MAX_ERRORS);
}

function writePersistedErrors(entries: DesktopErrorEntry[]): void {
  const bounded = entries.slice(0, MAX_ERRORS);
  memoryErrorBuffer = bounded;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ERROR_BUFFER_KEY, JSON.stringify(bounded));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function recordDesktopError(source: string, message: string): void {
  const entry: DesktopErrorEntry = {
    timestamp: new Date().toISOString(),
    source: sanitizeErrorSource(source),
    message: sanitizeErrorMessage(message),
  };

  const current = readPersistedErrors();
  const latest = current[0];
  if (
    latest &&
    latest.source === entry.source &&
    latest.message === entry.message &&
    Math.abs(Date.parse(entry.timestamp) - Date.parse(latest.timestamp)) < 2000
  ) {
    return;
  }

  writePersistedErrors([entry, ...current]);
}

export function getRecentDesktopErrors(): DesktopErrorEntry[] {
  return readPersistedErrors().map((item) => ({ ...item }));
}

export function clearDesktopErrors(): void {
  memoryErrorBuffer = [];
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(ERROR_BUFFER_KEY);
    }
  } catch {
    // ignore
  }
}

export function installDesktopErrorListeners(): () => void {
  if (typeof window === 'undefined') return () => {};

  const onError = (ev: ErrorEvent) => {
    recordDesktopError('runtime', ev.message || 'Runtime error');
  };
  const onRejection = (ev: PromiseRejectionEvent) => {
    const reason =
      ev.reason instanceof Error
        ? ev.reason.message
        : typeof ev.reason === 'string'
          ? ev.reason
          : 'Unhandled promise rejection';
    recordDesktopError('async', reason);
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}

function toEpochDay(isoOrDate: string | undefined): number | null {
  if (!isoOrDate || typeof isoOrDate !== 'string') return null;
  const datePart = isoOrDate.slice(0, 10);
  const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    const parsed = new Date(isoOrDate);
    if (Number.isNaN(parsed.getTime())) return null;
    return Math.floor(
      Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()) / 86_400_000,
    );
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return Math.floor(Date.UTC(year, month, day) / 86_400_000);
}

export interface ComputeDesktopUserStatsInput {
  sessions: FocusSession[];
  policies: EnforcementPolicy[];
  schedules: FocusSchedule[];
  plan: PlanTier;
}

export function computeDesktopUserStats({
  sessions,
  policies,
  schedules,
  plan,
}: ComputeDesktopUserStatsInput): FeedbackUserStats {
  const totalSessions = sessions.length;
  const completedSessions = sessions.filter((s) => Boolean(s.completed)).length;
  const totalFocusMinutes = sessions.reduce(
    (sum, s) => sum + Math.max(0, Number(s.actualMinutes) || 0),
    0,
  );
  const deepWorkHours = Math.round((totalFocusMinutes / 60) * 10) / 10;
  const completionRate =
    totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;
  const interceptionsBlocked = sessions.reduce(
    (sum, s) => sum + Math.max(0, Number(s.interceptionsBlocked) || 0),
    0,
  );

  const completedDaysSet = new Set<number>();
  for (const s of sessions) {
    if (!s.completed) continue;
    const dayNum = toEpochDay(s.startedAt || s.endedAt);
    if (dayNum !== null) {
      completedDaysSet.add(dayNum);
    }
  }

  let longestStreakDays = 0;
  let currentStreakDays = 0;

  if (completedDaysSet.size > 0) {
    const sortedDays = Array.from(completedDaysSet).sort((a, b) => a - b);
    let run = 1;
    longestStreakDays = 1;
    for (let i = 1; i < sortedDays.length; i += 1) {
      if (sortedDays[i] === sortedDays[i - 1] + 1) {
        run += 1;
        if (run > longestStreakDays) longestStreakDays = run;
      } else {
        run = 1;
      }
    }

    const todayDay = toEpochDay(new Date().toISOString());
    if (todayDay !== null) {
      let cursor = completedDaysSet.has(todayDay)
        ? todayDay
        : completedDaysSet.has(todayDay - 1)
          ? todayDay - 1
          : null;
      while (cursor !== null && completedDaysSet.has(cursor)) {
        currentStreakDays += 1;
        cursor -= 1;
      }
    }
  }

  return {
    totalSessions,
    completedSessions,
    totalFocusMinutes,
    deepWorkHours,
    completionRate,
    interceptionsBlocked,
    currentStreakDays,
    longestStreakDays,
    activePoliciesCount: policies.filter((p) => p.enabled).length,
    schedulesCount: schedules.length,
    planTier: plan,
  };
}

export interface BuildDesktopDiagnosticsInput {
  locale: Locale;
  theme: ThemeMode;
  accent: AccentPreset;
  syncEnabled: boolean;
  syncState: SyncQueueState;
}

export async function buildDesktopDiagnostics({
  locale,
  theme,
  accent,
  syncEnabled,
  syncState,
}: BuildDesktopDiagnosticsInput): Promise<FeedbackDiagnostics> {
  const health = await nativeHealthCheck();
  return {
    appVersion: health.appVersion || DESKTOP_APP_VERSION,
    os: health.os,
    osVersion: health.osVersion,
    arch: health.arch,
    engine: health.engine,
    nativeReady: health.ready,
    totalMemoryMb: health.totalMemoryMb,
    cpuCount: health.cpuCount,
    locale,
    theme,
    accent,
    syncEnabled,
    syncStatus: syncState.status,
    pendingSyncCount: syncState.pendingCount,
    lastSyncedAt: syncState.lastSyncedAt,
    recentErrors: getRecentDesktopErrors(),
    collectedAt: new Date().toISOString(),
  };
}
