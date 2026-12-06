import {
  getFirebaseDb,
  addDoc,
  collection,
  getDocs,
  query,
  where,
  writeBatch,
} from './firebase';
import {
  COOKIE_POLICY_VERSION,
  type AccentPreset,
  type CookiePreferences,
  type Locale,
  type TelemetryBatch,
  type TelemetryEvent,
  type ThemeMode,
} from './types';

const CONSENT_KEY = 'parry_analytics_consent_v1';
const COOKIE_PREFS_KEY = 'parry_cookie_preferences_v1';
const SUMMARY_KEY = 'parry_analytics_summary_v1';
const FLUSH_INTERVAL_MS = 30_000;
const MAX_BATCH_EVENTS = 80;
const HOVER_MIN_MS = 150;
const RAGE_WINDOW_MS = 600;
const RAGE_RADIUS_PX = 30;
const RAGE_MIN_CLICKS = 3;

export interface AnalyticsConfig {
  app: 'web' | 'desktop';
  getUid: () => string | null;
  getRoute: () => string;
  getTheme: () => ThemeMode;
  getAccent: () => AccentPreset;
  getLocale: () => Locale;
}

export interface TelemetrySummary {
  consent: boolean | null;
  sessionId: string;
  totalFlushedBatches: number;
  totalTrackedEvents: number;
  lastFlushAt: string | null;
}

const activeEngines = new Set<ParryAnalyticsEngine>();

export function loadCookiePreferences(): CookiePreferences | null {
  try {
    const raw = localStorage.getItem(COOKIE_PREFS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
    if (
      typeof parsed.preferences === 'boolean' &&
      typeof parsed.analytics === 'boolean'
    ) {
      return {
        essential: true,
        preferences: parsed.preferences,
        analytics: parsed.analytics,
        version:
          typeof parsed.version === 'string' && parsed.version.length > 0
            ? parsed.version
            : COOKIE_POLICY_VERSION,
        updatedAt:
          typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveCookiePreferences(
  prefs: Omit<CookiePreferences, 'essential' | 'version' | 'updatedAt'>,
): CookiePreferences {
  const next: CookiePreferences = {
    essential: true,
    preferences: Boolean(prefs.preferences),
    analytics: Boolean(prefs.analytics),
    version: COOKIE_POLICY_VERSION,
    updatedAt: new Date().toISOString(),
  };

  try {
    localStorage.setItem(COOKIE_PREFS_KEY, JSON.stringify(next));
    localStorage.setItem(CONSENT_KEY, String(next.analytics));
  } catch {
    // ignore storage errors
  }

  for (const engine of activeEngines) {
    engine.setConsent(next.analytics);
  }

  return next;
}

export function hasCookieDecision(): boolean {
  if (loadCookiePreferences() !== null) return true;
  return readConsent() !== null;
}

function readConsent(): boolean | null {
  const cookiePrefs = loadCookiePreferences();
  if (cookiePrefs !== null) return cookiePrefs.analytics;
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    if (v === 'true') return true;
    if (v === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

function detectOS(): string {
  const ua = navigator.userAgent || '';
  if (ua.includes('Windows')) return 'Windows';
  if (ua.includes('Mac OS')) return 'macOS';
  if (ua.includes('Linux')) return 'Linux';
  if (ua.includes('Android')) return 'Android';
  if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS';
  return 'Unknown';
}

function detectRegion(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

function isSensitiveElement(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (target.closest('[data-no-track]')) return true;
  const tag = target.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if ((target as HTMLElement).isContentEditable) return true;
  return false;
}

function findTrackId(target: EventTarget | null): string | undefined {
  if (!(target instanceof Element)) return undefined;
  const el = target.closest('[data-track-id]');
  return el?.getAttribute('data-track-id') || undefined;
}

export class ParryAnalyticsEngine {
  private config: AnalyticsConfig;
  private consent: boolean | null = readConsent();
  private sessionId: string =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  private buffer: TelemetryEvent[] = [];
  private timer: number | null = null;
  private rafPending = false;
  private lastHoverTs = 0;
  private recentClicks: Array<{ ts: number; x: number; y: number }> = [];
  private scrollMilestones = new Set<number>();
  private routeEnteredAt = Date.now();
  private lastRoute = '';
  private attached = false;
  private summary: TelemetrySummary;

  constructor(config: AnalyticsConfig) {
    this.config = config;
    this.lastRoute = config.getRoute();
    this.summary = this.loadSummary();
    activeEngines.add(this);
  }

  private loadSummary(): TelemetrySummary {
    try {
      const raw = localStorage.getItem(SUMMARY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<TelemetrySummary>;
        return {
          consent: this.consent,
          sessionId: this.sessionId,
          totalFlushedBatches: parsed.totalFlushedBatches ?? 0,
          totalTrackedEvents: parsed.totalTrackedEvents ?? 0,
          lastFlushAt: parsed.lastFlushAt ?? null,
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      consent: this.consent,
      sessionId: this.sessionId,
      totalFlushedBatches: 0,
      totalTrackedEvents: 0,
      lastFlushAt: null,
    };
  }

  private saveSummary(): void {
    try {
      this.summary.consent = this.consent;
      localStorage.setItem(SUMMARY_KEY, JSON.stringify(this.summary));
    } catch {
      // ignore storage errors
    }
  }

  getConsent(): boolean | null {
    return this.consent;
  }

  setConsent(allowed: boolean): void {
    this.consent = allowed;
    try {
      localStorage.setItem(CONSENT_KEY, String(allowed));
      const existing = loadCookiePreferences();
      if (!existing || existing.analytics !== allowed) {
        const nextPrefs: CookiePreferences = {
          essential: true,
          preferences: existing ? existing.preferences : allowed,
          analytics: allowed,
          version: COOKIE_POLICY_VERSION,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem(COOKIE_PREFS_KEY, JSON.stringify(nextPrefs));
      }
    } catch {
      // ignore
    }
    this.saveSummary();
    if (allowed) {
      this.start();
    } else {
      this.buffer = [];
      this.stop();
    }
  }

  getSummary(): TelemetrySummary {
    return { ...this.summary, consent: this.consent };
  }

  start(): void {
    if (this.consent !== true || this.attached) return;
    this.attached = true;
    this.routeEnteredAt = Date.now();
    this.lastRoute = this.config.getRoute();

    window.addEventListener('click', this.onClick, { passive: true });
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('error', this.onWindowError);
    window.addEventListener('unhandledrejection', this.onUnhandledRejection);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('pagehide', this.onPageHide);

    this.timer = window.setInterval(() => {
      void this.flush();
    }, FLUSH_INTERVAL_MS);
  }

  stop(): void {
    if (!this.attached) return;
    this.attached = false;
    window.removeEventListener('click', this.onClick);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('error', this.onWindowError);
    window.removeEventListener('unhandledrejection', this.onUnhandledRejection);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('pagehide', this.onPageHide);
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private push(event: TelemetryEvent): void {
    if (this.consent !== true) return;
    this.buffer.push(event);
    this.summary.totalTrackedEvents += 1;
    if (this.buffer.length >= MAX_BATCH_EVENTS) {
      void this.flush();
    }
  }

  trackFunnel(step: string, label?: string): void {
    this.push({
      type: 'funnel',
      ts: Date.now(),
      route: this.config.getRoute(),
      step,
      label,
    });
  }

  trackFeature(label: string, value?: number): void {
    this.push({
      type: 'feature',
      ts: Date.now(),
      route: this.config.getRoute(),
      label,
      value,
    });
  }

  notifyRouteChange(nextRoute: string): void {
    if (nextRoute === this.lastRoute) return;
    const dwellMs = Date.now() - this.routeEnteredAt;
    if (dwellMs >= 500) {
      this.push({
        type: 'dwell',
        ts: Date.now(),
        route: this.lastRoute,
        value: Math.round(dwellMs / 1000),
      });
    }
    this.lastRoute = nextRoute;
    this.routeEnteredAt = Date.now();
    this.scrollMilestones.clear();
  }

  private onClick = (ev: MouseEvent): void => {
    if (this.consent !== true || isSensitiveElement(ev.target)) return;
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const x = Math.round((ev.clientX / w) * 1000) / 10;
    const y = Math.round((ev.clientY / h) * 1000) / 10;
    const trackId = findTrackId(ev.target);
    const now = Date.now();

    this.push({
      type: 'click',
      ts: now,
      route: this.config.getRoute(),
      x,
      y,
      trackId,
    });

    // Click cluster detection (>=3 clicks within 600ms and 30px)
    this.recentClicks = this.recentClicks.filter((c) => now - c.ts <= RAGE_WINDOW_MS);
    this.recentClicks.push({ ts: now, x: ev.clientX, y: ev.clientY });
    const cluster = this.recentClicks.filter(
      (c) => Math.hypot(c.x - ev.clientX, c.y - ev.clientY) <= RAGE_RADIUS_PX,
    );
    if (cluster.length >= RAGE_MIN_CLICKS) {
      this.push({
        type: 'rage_click',
        ts: now,
        route: this.config.getRoute(),
        x,
        y,
        trackId,
        value: cluster.length,
      });
      this.recentClicks = [];
    }
  };

  private onPointerMove = (ev: PointerEvent): void => {
    if (this.consent !== true || this.rafPending) return;
    const now = performance.now();
    if (now - this.lastHoverTs < HOVER_MIN_MS) return;
    this.rafPending = true;
    const clientX = ev.clientX;
    const clientY = ev.clientY;
    const target = ev.target;
    window.requestAnimationFrame(() => {
      this.rafPending = false;
      this.lastHoverTs = performance.now();
      if (isSensitiveElement(target)) return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.push({
        type: 'hover',
        ts: Date.now(),
        route: this.config.getRoute(),
        x: Math.round((clientX / w) * 100),
        y: Math.round((clientY / h) * 100),
        trackId: findTrackId(target),
      });
    });
  };

  private onScroll = (): void => {
    if (this.consent !== true) return;
    const docEl = document.documentElement;
    const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.round((window.scrollY / maxScroll) * 100));
    for (const milestone of [25, 50, 75, 100]) {
      if (pct >= milestone && !this.scrollMilestones.has(milestone)) {
        this.scrollMilestones.add(milestone);
        this.push({
          type: 'scroll',
          ts: Date.now(),
          route: this.config.getRoute(),
          value: milestone,
        });
      }
    }
  };

  private onWindowError = (ev: ErrorEvent): void => {
    this.push({
      type: 'error',
      ts: Date.now(),
      route: this.config.getRoute(),
      label: String(ev.message || 'Runtime error').slice(0, 140),
    });
  };

  private onUnhandledRejection = (ev: PromiseRejectionEvent): void => {
    this.push({
      type: 'error',
      ts: Date.now(),
      route: this.config.getRoute(),
      label: String(ev.reason || 'Unhandled promise rejection').slice(0, 140),
    });
  };

  private onVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') {
      const dwellMs = Date.now() - this.routeEnteredAt;
      if (dwellMs >= 1000) {
        this.push({
          type: 'dwell',
          ts: Date.now(),
          route: this.config.getRoute(),
          value: Math.round(dwellMs / 1000),
        });
      }
      void this.flush();
    }
  };

  private onPageHide = (): void => {
    void this.flush();
  };

  async flush(): Promise<void> {
    if (this.consent !== true || this.buffer.length === 0) return;
    const events = this.buffer.splice(0, MAX_BATCH_EVENTS);
    const payload: TelemetryBatch = {
      sessionId: this.sessionId,
      uid: this.config.getUid(),
      app: this.config.app,
      os: detectOS(),
      viewport: `${window.innerWidth}x${window.innerHeight}`,
      theme: this.config.getTheme(),
      accent: this.config.getAccent(),
      locale: this.config.getLocale(),
      region: detectRegion(),
      createdAt: new Date().toISOString(),
      eventCount: events.length,
      events,
    };

    try {
      await addDoc(collection(getFirebaseDb(), 'telemetry_batches'), payload);
      this.summary.totalFlushedBatches += 1;
      this.summary.lastFlushAt = payload.createdAt;
      this.saveSummary();
    } catch {
      // Drop gracefully offline to avoid unbounded memory or stuck queues
    }
  }
}

export async function purgeUserTelemetry(uid: string): Promise<number> {
  try {
    const db = getFirebaseDb();
    const q = query(collection(db, 'telemetry_batches'), where('uid', '==', uid));
    const snap = await getDocs(q);
    if (snap.empty) return 0;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    return snap.size;
  } catch {
    return 0;
  }
}
