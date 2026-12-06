export type ThemeMode = 'dark' | 'light';
export type AccentPreset = 'blue' | 'monochrome' | 'emerald' | 'crimson';
export type Locale = 'en' | 'es' | 'fr' | 'de' | 'ja' | 'ko' | 'zh' | 'pt';
export type PlanTier = 'free' | 'pro_monthly' | 'pro_yearly' | 'lifetime_vip';
export type SessionDifficulty = 'standard' | 'timeout' | 'deep_focus';

export interface EnforcementPolicy {
  id: string;
  name: string;
  difficulty: SessionDifficulty;
  blockedProcesses: string[];
  recoveryIntervalSec: number;
  waitingRoomSec: number;
  enabled: boolean;
  updatedAt: string;
}

export interface FocusSchedule {
  id: string;
  label: string;
  days: number[];
  startTime: string;
  durationMin: number;
  policyId: string;
  enabled: boolean;
}

export interface FocusSession {
  id: string;
  title: string;
  policyId: string;
  policyName: string;
  difficulty: SessionDifficulty;
  plannedMinutes: number;
  actualMinutes: number;
  interceptionsBlocked: number;
  breaksTaken: number;
  completed: boolean;
  startedAt: string;
  endedAt: string;
}

export interface SessionBlueprint {
  title: string;
  plannedMinutes: number;
  difficulty: SessionDifficulty;
  policyId: string;
  waitingRoomSec: number;
  recoveryIntervalSec: number;
  targetProcesses: string[];
}

export interface ProcessEntry {
  pid: number;
  name: string;
  memoryMb: number;
  shielded: boolean;
  status: 'running' | 'intercepted' | 'monitored';
}

export interface ForegroundWindowInfo {
  pid: number;
  processName: string;
  title: string;
  blocked: boolean;
}

export interface SyncQueueItem {
  id: string;
  collection: 'profile' | 'policies' | 'schedules' | 'sessions';
  payload: unknown;
  createdAt: string;
}

export interface SyncQueueState {
  pendingCount: number;
  lastSyncedAt: string | null;
  status: 'synced' | 'syncing' | 'offline' | 'error';
  lastError: string | null;
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string;
  photoURL: string | null;
  emailVerified: boolean;
  plan: PlanTier;
  theme: ThemeMode;
  accent: AccentPreset;
  locale: Locale;
  analyticsConsent: boolean | null;
  syncEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export type FeedbackPlatform = 'windows_11' | 'windows_10' | 'browser_extension' | 'web_portal';
export type FeedbackCategory = 'feature' | 'bug' | 'billing' | 'support';
export type FeedbackPriority = 'low' | 'normal' | 'high';

export interface FeedbackTicket {
  id?: string;
  uid: string | null;
  email: string;
  category: FeedbackCategory;
  platform: FeedbackPlatform;
  priority: FeedbackPriority;
  appVersion: string;
  subject: string;
  message: string;
  status: 'open' | 'in_review' | 'resolved';
  adminNote?: string;
  createdAt: string;
}

export interface ChangelogEntry {
  id?: string;
  version: string;
  title: string;
  date: string;
  channel: 'stable' | 'beta';
  platforms: string[];
  summary: string;
  highlights: string[];
  published: boolean;
}

export interface VipLink {
  id: string;
  code: string;
  tier: PlanTier;
  maxUses: number;
  uses: number;
  revoked: boolean;
  note: string;
  createdAt: string;
  createdBy: string;
}

export interface AuditLogEntry {
  id?: string;
  actorUid: string;
  action: string;
  target: string;
  detail: string;
  timestamp: string;
}

export interface TelemetryEvent {
  type:
    | 'click'
    | 'hover'
    | 'rage_click'
    | 'scroll'
    | 'dwell'
    | 'funnel'
    | 'feature'
    | 'error';
  ts: number;
  route: string;
  x?: number;
  y?: number;
  trackId?: string;
  value?: number;
  label?: string;
  step?: string;
}

export interface TelemetryBatch {
  id?: string;
  sessionId: string;
  uid: string | null;
  app: 'web' | 'desktop';
  os: string;
  viewport: string;
  theme: ThemeMode;
  accent: AccentPreset;
  locale: Locale;
  region: string;
  createdAt: string;
  eventCount: number;
  events: TelemetryEvent[];
}
