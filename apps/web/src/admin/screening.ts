import type { PlanTier, TelemetryBatch, TelemetryEvent } from '@parry/shared';

export type EngagementTier = 'Active' | 'Steady' | 'New' | 'Inactive';
export type TrustStatus = 'Quiet' | 'Watch' | 'Needs Check';
export type HealthStatus = TrustStatus;

export interface MemberRecord {
  uid: string;
  email: string;
  displayName: string;
  handle: string;
  bio: string;
  photoURL: string | null;
  plan: PlanTier;
  syncEnabled: boolean;
  paused: boolean;
  founderNote: string;
  updatedAt: string;
  createdAt: string;
}

export interface MemberScreeningResult {
  healthScore: number; // 0..100 visual meter percentage
  healthLabel: 'Healthy' | 'Fair' | 'Needs Check';
  engagementTier: EngagementTier;
  trustStatus: TrustStatus;
  flags: string[];
  batchCount: number;
  totalEvents: number;
  rageClicks: number;
  runtimeErrors: number;
  lastActive: string | null;
  os: string;
  locale: string;
  region: string;
  highestFunnel: string;
  recentEvents: Array<{
    type: string;
    kindLabel: string;
    route: string;
    detail: string;
    ts: number;
  }>;
}

const FUNNEL_RANK: Record<string, number> = {
  visit: 1,
  pricing: 2,
  download: 3,
  walkthrough_step: 4,
  session_start: 5,
  session_complete: 6,
};

const FUNNEL_LABELS: Record<string, string> = {
  visit: 'Visited site',
  pricing: 'Viewed pricing',
  download: 'Downloaded app',
  walkthrough_step: 'Started welcome guide',
  session_start: 'Started focus',
  session_complete: 'Completed focus',
};

const EVENT_TYPE_LABELS: Record<TelemetryEvent['type'], string> = {
  click: 'Click',
  hover: 'Hover',
  rage_click: 'Repeated clicks',
  scroll: 'Scroll',
  dwell: 'Reading time',
  funnel: 'Step reached',
  feature: 'Feature used',
  error: 'App issue',
};

export function formatJourneyStep(step: string | undefined): string {
  if (!step) return '—';
  return FUNNEL_LABELS[step] ?? step.replace(/_/g, ' ');
}

export function screenMember(
  member: MemberRecord,
  allBatches: TelemetryBatch[],
): MemberScreeningResult {
  const userBatches = allBatches.filter((b) => b.uid === member.uid);
  const events = userBatches.flatMap((b) => (Array.isArray(b.events) ? b.events : []));
  const latest = userBatches[0] ?? null;

  const rageClicks = events.filter((e) => e.type === 'rage_click').length;
  const runtimeErrors = events.filter((e) => e.type === 'error').length;
  const distinctRegions = new Set(userBatches.map((b) => b.region).filter(Boolean)).size;

  // Highest reached milestone
  let highestFunnel = '—';
  let bestRank = 0;
  for (const ev of events) {
    if (ev.type === 'funnel' && ev.step) {
      const rank = FUNNEL_RANK[ev.step] ?? 1;
      if (rank > bestRank) {
        bestRank = rank;
        highestFunnel = formatJourneyStep(ev.step);
      }
    }
  }

  // Internal health gauge (0..100) used for smooth progress bar & sorting
  let score = 64;
  if (member.displayName) score += 8;
  if (member.handle) score += 6;
  if (member.syncEnabled) score += 6;
  if (bestRank >= 5) score += 14;
  else if (bestRank >= 3) score += 8;
  else if (userBatches.length > 0) score += 4;

  score -= Math.min(24, rageClicks * 6);
  score -= Math.min(28, runtimeErrors * 7);
  if (member.paused) score -= 35;
  const healthScore = Math.max(0, Math.min(100, Math.round(score)));
  const healthLabel: MemberScreeningResult['healthLabel'] =
    healthScore >= 75 ? 'Healthy' : healthScore >= 45 ? 'Fair' : 'Needs Check';

  // Activity tier
  const lastActive = latest?.createdAt || member.updatedAt || null;
  let engagementTier: EngagementTier = 'New';
  if (lastActive) {
    const parsedTime = new Date(lastActive).getTime();
    if (Number.isFinite(parsedTime)) {
      const ageHours = (Date.now() - parsedTime) / (1000 * 60 * 60);
      if (ageHours <= 48 && events.length >= 6) {
        engagementTier = 'Active';
      } else if (ageHours <= 24 * 14 && (events.length > 0 || member.syncEnabled)) {
        engagementTier = 'Steady';
      } else if (ageHours > 24 * 14) {
        engagementTier = 'Inactive';
      }
    }
  }

  // Calm everyday status & plain-language notes
  const flags: string[] = [];
  if (member.paused) {
    flags.push('Cloud access is currently paused for this account.');
  }
  if (rageClicks >= 3) {
    flags.push(`Repeated quick clicks noticed in one area (${rageClicks} times).`);
  }
  if (runtimeErrors >= 4) {
    flags.push(`Several app errors reported recently (${runtimeErrors} reports).`);
  }
  if (distinctRegions >= 3) {
    flags.push(`Signed in across multiple time zones (${distinctRegions} regions).`);
  }

  let trustStatus: TrustStatus = 'Quiet';
  if (member.paused || runtimeErrors >= 4 || rageClicks >= 5 || distinctRegions >= 4) {
    trustStatus = 'Needs Check';
  } else if (rageClicks >= 3 || distinctRegions >= 3 || runtimeErrors >= 2) {
    trustStatus = 'Watch';
  }

  const recentEvents = events
    .slice()
    .sort((a, b) => (Number(b.ts) || 0) - (Number(a.ts) || 0))
    .slice(0, 10)
    .map((ev) => ({
      type: ev.type,
      kindLabel: EVENT_TYPE_LABELS[ev.type] ?? 'Activity',
      route: ev.route || '/',
      detail:
        ev.label ||
        (ev.step ? formatJourneyStep(ev.step) : '') ||
        ev.trackId ||
        (ev.value !== undefined ? String(ev.value) : 'Page view'),
      ts: Number(ev.ts) || 0,
    }));

  return {
    healthScore,
    healthLabel,
    engagementTier,
    trustStatus,
    flags,
    batchCount: userBatches.length,
    totalEvents: events.length,
    rageClicks,
    runtimeErrors,
    lastActive,
    os: latest?.os || '—',
    locale: latest?.locale ? latest.locale.toUpperCase() : '—',
    region: latest?.region || '—',
    highestFunnel,
    recentEvents,
  };
}
