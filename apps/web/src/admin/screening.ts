import type { PlanTier, TelemetryBatch } from '@parry/shared';

export type EngagementTier = 'Active' | 'Steady' | 'New' | 'Quiet';
export type TrustStatus = 'Clear' | 'Watch' | 'Needs Review';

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
  healthScore: number; // 0..100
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
  recentEvents: Array<{ type: string; route: string; detail: string; ts: number }>;
}

const FUNNEL_RANK: Record<string, number> = {
  visit: 1,
  pricing: 2,
  download: 3,
  walkthrough_step: 4,
  session_start: 5,
  session_complete: 6,
};

export function screenMember(
  member: MemberRecord,
  allBatches: TelemetryBatch[],
): MemberScreeningResult {
  const userBatches = allBatches.filter((b) => b.uid === member.uid);
  const events = userBatches.flatMap((b) => b.events);
  const latest = userBatches[0] ?? null;

  const rageClicks = events.filter((e) => e.type === 'rage_click').length;
  const runtimeErrors = events.filter((e) => e.type === 'error').length;
  const distinctRegions = new Set(userBatches.map((b) => b.region).filter(Boolean)).size;

  // Highest reached funnel step
  let highestFunnel = '—';
  let bestRank = 0;
  for (const ev of events) {
    if (ev.type === 'funnel' && ev.step) {
      const rank = FUNNEL_RANK[ev.step] ?? 1;
      if (rank > bestRank) {
        bestRank = rank;
        highestFunnel = ev.step;
      }
    }
  }

  // Health Score (0..100)
  let score = 62;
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

  // Engagement Tier
  const lastActive = latest?.createdAt || member.updatedAt || null;
  let engagementTier: EngagementTier = 'New';
  if (lastActive) {
    const ageHours = (Date.now() - new Date(lastActive).getTime()) / (1000 * 60 * 60);
    if (ageHours <= 48 && events.length >= 6) {
      engagementTier = 'Active';
    } else if (ageHours <= 24 * 14 && (events.length > 0 || member.syncEnabled)) {
      engagementTier = 'Steady';
    } else if (ageHours > 24 * 14) {
      engagementTier = 'Quiet';
    }
  }

  // Trust Status & plain-English screening flags
  const flags: string[] = [];
  if (member.paused) {
    flags.push('Account is currently paused by founder.');
  }
  if (rageClicks >= 3) {
    flags.push(`Repeated rapid clicks detected (${rageClicks} clusters).`);
  }
  if (runtimeErrors >= 4) {
    flags.push(`High app error rate (${runtimeErrors} events).`);
  }
  if (distinctRegions >= 3) {
    flags.push(`Rapid region switching detected (${distinctRegions} time zones).`);
  }

  let trustStatus: TrustStatus = 'Clear';
  if (member.paused || runtimeErrors >= 4 || rageClicks >= 5 || distinctRegions >= 4) {
    trustStatus = 'Needs Review';
  } else if (rageClicks >= 3 || distinctRegions >= 3 || runtimeErrors >= 2) {
    trustStatus = 'Watch';
  }

  const recentEvents = events
    .slice()
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 10)
    .map((ev) => ({
      type: ev.type,
      route: ev.route,
      detail: ev.label || ev.step || ev.trackId || (ev.value !== undefined ? String(ev.value) : 'interaction'),
      ts: ev.ts,
    }));

  return {
    healthScore,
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
