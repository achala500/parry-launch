export type ThemeMode = 'dark' | 'light' | 'system';
export type AccentPreset = 'blue' | 'monochrome' | 'emerald' | 'crimson';
export type Locale = 'en' | 'es' | 'fr' | 'de' | 'ja' | 'ko' | 'zh' | 'pt';
export type PlanTier = 'free' | 'pro_monthly' | 'pro_yearly' | 'lifetime_vip';
export type SessionDifficulty = 'standard' | 'timeout' | 'deep_focus';

export interface EnforcementPolicy {
  id: string;
  name: string;
  difficulty: SessionDifficulty;
  blockedProcesses: string[];
  blockedTitleKeywords?: string[];
  alwaysAllowedExes?: string[];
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
  endTime?: string;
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
  emergencyOverride?: boolean;
  emergencyOverrideAt?: string;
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

export interface InstalledApp {
  id: string;
  name: string;
  exeName: string;
  exePath: string;
  category: string;
  iconDataUrl: string | null;
  isRunning: boolean;
}

export interface InterceptionEvent {
  appId: string;
  appName: string;
  exeName: string;
  iconDataUrl: string | null;
  windowTitle: string;
  difficulty?: string;
  remainingSec?: number;
  nextCooldownMin?: number;
  timestamp: string;
}

export interface CategoryBreakdown {
  focusedSec: number;
  productiveSec: number;
  neutralSec: number;
  distractingSec: number;
}

export interface UsageBucket {
  label: string;
  focusedSec: number;
  productiveSec: number;
  neutralSec: number;
  distractingSec: number;
  totalSec: number;
}

export interface RankedAppUsage {
  appId: string;
  name: string;
  exeName: string;
  category: string;
  seconds: number;
  sharePct: number;
  iconDataUrl: string | null;
}

export interface ScreenTimeSummary {
  range: 'today' | '7d' | '30d' | string;
  totalSeconds: number;
  dailyAverageSeconds: number;
  deltaPercent: number | null;
  focusScore: number;
  pickups: number;
  categories: CategoryBreakdown;
  buckets: UsageBucket[];
  topApps: RankedAppUsage[];
  trackingActive: boolean;
  hasData: boolean;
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

export interface BrowserAuthCallbackPayload {
  state: string;
  idToken: string;
  email?: string;
  displayName?: string;
}

export interface OtaManifest {
  version: string;
  notes: string;
  pub_date: string;
  platforms: Record<string, { signature: string; url: string }>;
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

export const COOKIE_POLICY_VERSION = '2026-12-06';
export const TOS_VERSION = '2026-12-06';

export interface CookiePreferences {
  essential: true;
  preferences: boolean;
  analytics: boolean;
  version: string;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string;
  handle: string;
  bio: string;
  photoURL: string | null;
  emailVerified: boolean;
  plan: PlanTier;
  theme: ThemeMode;
  accent: AccentPreset;
  locale: Locale;
  defaultDifficulty: SessionDifficulty;
  launchAtStartup: boolean;
  globalHotkey: string;
  analyticsConsent: boolean | null;
  cookiePreferences?: CookiePreferences;
  tosAcceptedVersion?: string;
  tosAcceptedAt?: string;
  syncEnabled: boolean;
  paused?: boolean;
  founderNote?: string;
  sessionVersion: number;
  createdAt: string;
  updatedAt: string;
}

export type UpdateUrgency = 'silent' | 'recommended' | 'critical';

export interface SystemRuntimeConfig {
  announcementEnabled: boolean;
  announcementText: string;
  maintenanceMode: boolean;
  maintenanceNote: string;
  allowSignups: boolean;
  regionalPricingEnabled: boolean;
  downloadsEnabled: boolean;
  latestVersion?: string;
  releaseNotes?: string;
  updateUrgency?: UpdateUrgency;
  updatedAt: string;
  updatedBy: string;
}

export const DEFAULT_RUNTIME_CONFIG: SystemRuntimeConfig = {
  announcementEnabled: false,
  announcementText: '',
  maintenanceMode: false,
  maintenanceNote: 'We are doing a quick behind-the-scenes update right now. The PARRY app on your computer continues working normally.',
  allowSignups: true,
  regionalPricingEnabled: true,
  downloadsEnabled: true,
  latestVersion: '0.3.0',
  releaseNotes:
    'PARRY 0.3.0 — Real Windows app picker with native icons, 400ms AV-safe shield overlay, automatic Screen Time insights, and emergency safety override.',
  updateUrgency: 'silent',
  updatedAt: '',
  updatedBy: '',
};

export type FeedbackPlatform = 'windows_11' | 'windows_10' | 'browser_extension' | 'web_portal';
export type FeedbackCategory = 'feature' | 'bug' | 'billing' | 'support';
export type FeedbackPriority = 'low' | 'normal' | 'high';

export interface FeedbackUserStats {
  totalSessions: number;
  completedSessions: number;
  totalFocusMinutes: number;
  deepWorkHours: number;
  completionRate: number;
  interceptionsBlocked: number;
  currentStreakDays: number;
  longestStreakDays: number;
  activePoliciesCount: number;
  schedulesCount: number;
  planTier: PlanTier;
}

export interface FeedbackDiagnostics {
  appVersion: string;
  os: string;
  osVersion?: string;
  arch: string;
  engine: string;
  nativeReady: boolean;
  totalMemoryMb?: number;
  cpuCount?: number;
  locale: Locale;
  theme: ThemeMode;
  accent: AccentPreset;
  syncEnabled: boolean;
  syncStatus: string;
  pendingSyncCount: number;
  lastSyncedAt: string | null;
  recentErrors: Array<{ timestamp: string; source: string; message: string }>;
  collectedAt: string;
}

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
  source?: 'web' | 'desktop';
  diagnosticsIncluded?: boolean;
  userStats?: FeedbackUserStats;
  diagnostics?: FeedbackDiagnostics;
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
