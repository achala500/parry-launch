import type {
  EnforcementPolicy,
  FocusSchedule,
  FocusSession,
  SessionBlueprint,
  SessionDifficulty,
} from '@parry/shared';

const POLICIES_KEY = 'parry_policies_v3';
const SCHEDULES_KEY = 'parry_schedules_v3';
const SESSIONS_KEY = 'parry_sessions_v3';
const WALKTHROUGH_KEY = 'parry_walkthrough_done_v3';

export const DEFAULT_POLICIES: EnforcementPolicy[] = [
  {
    id: 'pol-deep-work',
    name: 'Deep Work',
    difficulty: 'timeout',
    blockedProcesses: ['Discord.exe', 'Steam.exe', 'Spotify.exe', 'Telegram.exe'],
    blockedTitleKeywords: ['reddit', 'twitch', 'instagram'],
    alwaysAllowedExes: ['SystemSettings.exe', 'CalculatorApp.exe', 'PhoneExperienceHost.exe'],
    recoveryIntervalSec: 300,
    waitingRoomSec: 8,
    enabled: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'pol-deep-focus',
    name: 'Strict Sprint',
    difficulty: 'deep_focus',
    blockedProcesses: ['Discord.exe', 'Steam.exe', 'WhatsApp.exe', 'Slack.exe', 'EpicGamesLauncher.exe'],
    blockedTitleKeywords: ['reddit', 'twitch', 'tiktok'],
    alwaysAllowedExes: ['SystemSettings.exe', 'CalculatorApp.exe', 'PhoneExperienceHost.exe'],
    recoveryIntervalSec: 180,
    waitingRoomSec: 8,
    enabled: true,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'pol-evening-winddown',
    name: 'Evening Wind-Down',
    difficulty: 'standard',
    blockedProcesses: ['Discord.exe', 'Steam.exe'],
    blockedTitleKeywords: [],
    alwaysAllowedExes: ['SystemSettings.exe', 'CalculatorApp.exe', 'PhoneExperienceHost.exe'],
    recoveryIntervalSec: 300,
    waitingRoomSec: 8,
    enabled: true,
    updatedAt: new Date().toISOString(),
  },
];

export function loadPolicies(): EnforcementPolicy[] {
  try {
    const raw = localStorage.getItem(POLICIES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as EnforcementPolicy[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((p) => ({
          ...p,
          blockedTitleKeywords: Array.isArray(p.blockedTitleKeywords) ? p.blockedTitleKeywords : [],
          alwaysAllowedExes: Array.isArray(p.alwaysAllowedExes)
            ? p.alwaysAllowedExes
            : ['SystemSettings.exe', 'CalculatorApp.exe', 'PhoneExperienceHost.exe'],
        }));
      }
    }
  } catch {
    // fallback
  }
  return DEFAULT_POLICIES;
}

export function savePolicies(policies: EnforcementPolicy[]): void {
  localStorage.setItem(POLICIES_KEY, JSON.stringify(policies));
}

export function loadSchedules(): FocusSchedule[] {
  try {
    const raw = localStorage.getItem(SCHEDULES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FocusSchedule[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return [];
}

export function saveSchedules(schedules: FocusSchedule[]): void {
  localStorage.setItem(SCHEDULES_KEY, JSON.stringify(schedules));
}

export function loadSessions(): FocusSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FocusSession[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return [];
}

export function saveSessions(sessions: FocusSession[]): void {
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
}

export function isWalkthroughDone(): boolean {
  return localStorage.getItem(WALKTHROUGH_KEY) === 'true';
}

export function setWalkthroughDone(done: boolean): void {
  localStorage.setItem(WALKTHROUGH_KEY, String(done));
}

export function parseSessionIntent(
  input: string,
  policies: EnforcementPolicy[],
  fallbackTitle = 'Focus session',
): SessionBlueprint {
  const clean = input.trim();
  const lower = clean.toLowerCase();

  let plannedMinutes = 50;
  const hourMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/);
  const minMatch = lower.match(/(\d+)\s*(?:m|min|mins|minute|minutes)\b/);
  if (hourMatch) {
    plannedMinutes = Math.max(10, Math.min(240, Math.round(parseFloat(hourMatch[1]) * 60)));
  } else if (minMatch) {
    plannedMinutes = Math.max(5, Math.min(240, parseInt(minMatch[1], 10)));
  }

  let difficulty: SessionDifficulty = 'timeout';
  if (/\b(deep|exam|thesis|final|strict)\b/.test(lower)) {
    difficulty = 'deep_focus';
  } else if (/\b(standard|light|review|draft|evening)\b/.test(lower)) {
    difficulty = 'standard';
  }

  const matchedPolicy =
    policies.find((p) => p.difficulty === difficulty && p.enabled) ??
    policies.find((p) => p.enabled) ??
    policies[0] ??
    DEFAULT_POLICIES[0];

  const strippedTitle = clean
    .replace(/\b\d+(?:\.\d+)?\s*(?:h|hr|hrs|hour|hours|m|min|mins|minute|minutes)\b/gi, '')
    .replace(/\b(deep focus|deep|timeout|standard|strict)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const title = strippedTitle
    ? strippedTitle.charAt(0).toUpperCase() + strippedTitle.slice(1)
    : fallbackTitle;

  return {
    title,
    plannedMinutes,
    difficulty,
    policyId: matchedPolicy.id,
    waitingRoomSec: 8,
    recoveryIntervalSec: matchedPolicy.recoveryIntervalSec,
    targetProcesses: matchedPolicy.blockedProcesses,
  };
}
