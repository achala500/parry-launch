import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  LogIn,
  MessageSquare,
  Minus,
  Settings,
  ShieldCheck,
  Square,
  Target,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  COOKIE_POLICY_VERSION,
  ConsentBanner,
  CookiePreferencesModal,
  DEFAULT_RUNTIME_CONFIG,
  LanguageSwitcher,
  PAGE_VARIANTS,
  ParryAnalyticsEngine,
  ParryMark,
  SPRING_DEFAULT,
  SPRING_FAST,
  TAP_PRESS,
  TOS_VERSION,
  applyAppearanceToDom,
  createTranslator,
  detectBrowserLocale,
  doc,
  ensureUserProfile,
  formatLocaleNumber,
  getDoc,
  getFirebaseAuth,
  getFirebaseDb,
  loadCookiePreferences,
  onAuthStateChanged,
  saveCookiePreferences,
  type AccentPreset,
  type CookiePreferences,
  type EnforcementPolicy,
  type FocusSchedule,
  type FocusSession,
  type InstalledApp,
  type InterceptionEvent,
  type Locale,
  type PlanTier,
  type SessionBlueprint,
  type SessionDifficulty,
  type SyncQueueState,
  type SystemRuntimeConfig,
  type ThemeMode,
  type UpdateUrgency,
  type User,
} from '@parry/shared';
import {
  DESKTOP_APP_VERSION,
  buildEnforcementPayload,
  checkForNativeUpdate,
  clearMonotonicSession,
  closeMainWindow,
  configureShieldEnforcement,
  detachNativeCapsule,
  discoverUserApps,
  dismissShieldOverlay,
  getLatestInterception,
  listenEmergencyOverride,
  listenInterceptions,
  minimizeMainWindow,
  nativeHealthCheck,
  sendDesktopNotification,
  setDeepFocusLock,
  setLaunchAtStartup,
  snoozeShieldEnforcement,
  startMonotonicSession,
  syncNativeCapsule,
  toggleMaximizeMainWindow,
  triggerEmergencyOverride,
  updateTrayTooltip,
  type UpdateInfo,
} from './bridge';
import { createDesktopExtraTranslator } from './desktopI18n';
import { createV3Translator } from './v3Labels';
import { installDesktopErrorListeners, recordDesktopError } from './stats';
import {
  loadPolicies,
  loadSchedules,
  loadSessions,
  savePolicies,
  saveSchedules,
  saveSessions,
} from './store';
import { syncQueue } from './syncQueue';
import { CapsuleView } from './components/CapsuleView';
import { FocusWorkspace, type ActiveSessionState } from './components/FocusWorkspace';
import { RulesView } from './components/RulesView';
import { InsightsView } from './components/InsightsView';
import { SupportView } from './components/SupportView';
import { SettingsView } from './components/SettingsView';
import { AccountPanel } from './components/AccountPanel';
import { UpdaterBanner } from './components/UpdaterBanner';
import { TermsModal } from './components/TermsModal';
import { ShieldOverlayCard } from './components/ShieldOverlayWindow';

type DesktopTab = 'focus' | 'rules' | 'insights' | 'support' | 'settings';

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
const TOS_VERSION_KEY = 'parry_tos_version';
const TOS_ACCEPTED_AT_KEY = 'parry_tos_accepted_at';

function playCalmChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(660, ctx.currentTime + 0.35);
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.68);
  } catch {
    // ignore WebAudio restrictions
  }
}

function compareSemver(a: string, b: string): number {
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

function StandaloneShieldWindow({ locale }: { locale: Locale }) {
  const t = useMemo(() => createTranslator(locale), [locale]);
  const [eventData, setEventData] = useState<InterceptionEvent>(() => ({
    appId: 'discord.exe',
    appName: 'Distracting app',
    exeName: 'Discord.exe',
    iconDataUrl: null,
    windowTitle: '',
    difficulty: 'timeout',
    remainingSec: 1200,
    nextCooldownMin: 15,
    timestamp: new Date().toISOString(),
  }));

  useEffect(() => {
    void getLatestInterception().then((ev) => {
      if (ev) setEventData(ev);
    });
    let unlisten: (() => void) | null = null;
    void listenInterceptions((ev) => setEventData(ev)).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, []);

  const difficulty: SessionDifficulty =
    eventData.difficulty === 'deep_focus'
      ? 'deep_focus'
      : eventData.difficulty === 'standard'
        ? 'standard'
        : 'timeout';

  return (
    <div
      data-tauri-drag-region
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--canvas)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <ShieldOverlayCard
        interception={eventData}
        difficulty={difficulty}
        remainingSec={eventData.remainingSec ?? 1200}
        elapsedPct={50}
        nextCooldownMin={eventData.nextCooldownMin ?? 15}
        locale={locale}
        t={t}
        onReturnToFocus={() => void dismissShieldOverlay()}
        onTakeBreak={(mins) => void snoozeShieldEnforcement(mins)}
        onEmergencyOverride={() => void triggerEmergencyOverride()}
      />
    </div>
  );
}

export function App() {
  const viewParam = useMemo(
    () => new URLSearchParams(window.location.search).get('view'),
    [],
  );
  const isCapsuleWindow = viewParam === 'capsule';
  const isShieldWindow = viewParam === 'shield';
  const isPrimaryWindow = !isCapsuleWindow && !isShieldWindow;

  const [theme, setTheme] = useState<ThemeMode>(
    () => (localStorage.getItem('parry_theme') as ThemeMode) || 'dark',
  );
  const [accent, setAccent] = useState<AccentPreset>(
    () => (localStorage.getItem('parry_accent') as AccentPreset) || 'blue',
  );
  const [locale, setLocale] = useState<Locale>(() => detectBrowserLocale());
  const [defaultDifficulty, setDefaultDifficulty] = useState<SessionDifficulty>(
    () => (localStorage.getItem('parry_default_difficulty') as SessionDifficulty) || 'timeout',
  );
  const [launchAtStartup, setStartupState] = useState<boolean>(
    () => localStorage.getItem('parry_launch_startup') === 'true',
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    () => localStorage.getItem('parry_sound_enabled') !== 'false',
  );

  const t = useMemo(() => createTranslator(locale), [locale]);
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const v3 = useMemo(() => createV3Translator(locale), [locale]);

  const [tab, setTab] = useState<DesktopTab>('focus');
  const [policies, setPolicies] = useState<EnforcementPolicy[]>(() => loadPolicies());
  const [schedules, setSchedules] = useState<FocusSchedule[]>(() => loadSchedules());
  const [sessions, setSessions] = useState<FocusSession[]>(() => loadSessions());
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);
  const [scanningApps, setScanningApps] = useState(false);

  const [activeSession, setActiveSession] = useState<ActiveSessionState | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [profileDisplayName, setProfileDisplayName] = useState<string | null>(null);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null);
  const [plan, setPlan] = useState<PlanTier>('free');
  const [syncEnabled, setSyncEnabled] = useState(true);
  const syncEnabledRef = useRef(syncEnabled);
  syncEnabledRef.current = syncEnabled;

  const [syncState, setSyncState] = useState<SyncQueueState>(() => syncQueue.getState());
  const [accountOpen, setAccountOpen] = useState(false);
  const [nativeUpdate, setNativeUpdate] = useState<UpdateInfo | null>(null);
  const [runtimeOta, setRuntimeOta] = useState<{
    version: string;
    notes: string;
    urgency: UpdateUrgency;
  } | null>(null);
  const [otaDismissed, setOtaDismissed] = useState(false);

  const [tosAcceptedVersion, setTosAcceptedVersion] = useState<string | null>(
    () => localStorage.getItem(TOS_VERSION_KEY),
  );
  const [tosAcceptedAt, setTosAcceptedAt] = useState<string | null>(
    () => localStorage.getItem(TOS_ACCEPTED_AT_KEY),
  );
  const [termsReviewOpen, setTermsReviewOpen] = useState(false);

  const analyticsRef = useRef<ParryAnalyticsEngine | null>(null);
  const [consentState, setConsentState] = useState<boolean | null>(null);
  const [cookieModalOpen, setCookieModalOpen] = useState(false);
  const [cookiePrefs, setCookiePrefs] = useState<CookiePreferences>(
    () =>
      loadCookiePreferences() ?? {
        essential: true,
        preferences: true,
        analytics: false,
        version: COOKIE_POLICY_VERSION,
        updatedAt: '',
      },
  );

  // Privacy-safe global error ring buffer
  useEffect(() => {
    if (!isPrimaryWindow) return;
    return installDesktopErrorListeners();
  }, [isPrimaryWindow]);

  useEffect(() => {
    applyAppearanceToDom(theme, accent, locale);
    localStorage.setItem('parry_theme', theme);
    localStorage.setItem('parry_accent', accent);
    localStorage.setItem('parry_locale', locale);
    localStorage.setItem('parry_default_difficulty', defaultDifficulty);
    if (user && syncEnabled) {
      syncQueue.enqueue(
        'profile',
        { theme, accent, locale, defaultDifficulty, updatedAt: new Date().toISOString() },
        user.uid,
        true,
      );
    }

    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onSystemChange = () => applyAppearanceToDom('system', accent, locale);
    mq.addEventListener('change', onSystemChange);
    return () => mq.removeEventListener('change', onSystemChange);
  }, [theme, accent, locale, defaultDifficulty, user, syncEnabled]);

  useEffect(() => {
    if (!isPrimaryWindow) return;
    const engine = new ParryAnalyticsEngine({
      app: 'desktop',
      getUid: () => user?.uid ?? null,
      getRoute: () => `/desktop/${tab}`,
      getTheme: () => theme,
      getAccent: () => accent,
      getLocale: () => locale,
    });
    analyticsRef.current = engine;
    setConsentState(engine.getConsent());
    if (engine.getConsent() === true) engine.start();
    return () => engine.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPrimaryWindow]);

  useEffect(() => {
    analyticsRef.current?.notifyRouteChange(`/desktop/${tab}`);
  }, [tab]);

  // OTA Update Check + Runtime Config Push Poll (on launch & every 6 hours)
  useEffect(() => {
    if (!isPrimaryWindow) return;
    const pollUpdates = async () => {
      try {
        const snap = await getDoc(doc(getFirebaseDb(), 'system_config', 'runtime'));
        if (snap.exists()) {
          const cfg = { ...DEFAULT_RUNTIME_CONFIG, ...(snap.data() as Partial<SystemRuntimeConfig>) };
          const targetVer = (cfg.latestVersion || '').trim();
          const urgency: UpdateUrgency = cfg.updateUrgency || 'silent';
          if (targetVer && compareSemver(targetVer, DESKTOP_APP_VERSION) > 0 && urgency !== 'silent') {
            setRuntimeOta({
              version: targetVer,
              notes: cfg.releaseNotes || DEFAULT_RUNTIME_CONFIG.releaseNotes || '',
              urgency,
            });
          } else {
            setRuntimeOta(null);
          }
        }
      } catch {
        // offline
      }
      const upd = await checkForNativeUpdate().catch(() => null);
      if (upd) setNativeUpdate(upd);
    };

    void pollUpdates();
    const id = window.setInterval(() => void pollUpdates(), SIX_HOURS_MS);
    return () => window.clearInterval(id);
  }, [isPrimaryWindow]);

  // Auth + SyncQueue initialization
  useEffect(() => {
    if (!isPrimaryWindow) return;
    const unsubSync = syncQueue.subscribe(setSyncState);
    const unsubAuth = onAuthStateChanged(getFirebaseAuth(), async (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);
      if (nextUser) {
        const db = getFirebaseDb();
        const localTosVer = localStorage.getItem(TOS_VERSION_KEY);
        const localTosAt = localStorage.getItem(TOS_ACCEPTED_AT_KEY);
        const tosExtra =
          localTosVer === TOS_VERSION
            ? {
                tosAcceptedVersion: TOS_VERSION,
                ...(localTosAt ? { tosAcceptedAt: localTosAt } : {}),
              }
            : undefined;

        const ensureRes = await ensureUserProfile(db, nextUser, tosExtra);
        if (!ensureRes.ok && ensureRes.permissionDenied) {
          recordDesktopError('auth', 'profile-permission-denied');
        }

        try {
          const snap = await getDoc(doc(db, 'users', nextUser.uid));
          if (snap.exists()) {
            const data = snap.data();
            if (data.plan) setPlan(data.plan as PlanTier);
            if (data.locale) setLocale(data.locale as Locale);
            if (data.theme) setTheme(data.theme as ThemeMode);
            if (data.accent) setAccent(data.accent as AccentPreset);
            if (data.defaultDifficulty) {
              setDefaultDifficulty(data.defaultDifficulty as SessionDifficulty);
            }
            setProfileDisplayName(
              typeof data.displayName === 'string' && data.displayName.trim()
                ? data.displayName
                : nextUser.displayName || null,
            );
            setProfilePhotoUrl(
              typeof data.photoURL === 'string' && data.photoURL
                ? data.photoURL
                : nextUser.photoURL || null,
            );
            if (data.tosAcceptedVersion === TOS_VERSION) {
              localStorage.setItem(TOS_VERSION_KEY, TOS_VERSION);
              setTosAcceptedVersion(TOS_VERSION);
              if (typeof data.tosAcceptedAt === 'string' && data.tosAcceptedAt) {
                localStorage.setItem(TOS_ACCEPTED_AT_KEY, data.tosAcceptedAt);
                setTosAcceptedAt(data.tosAcceptedAt);
              }
            }
          }
        } catch {
          // offline
        }
        void syncQueue.flush(nextUser.uid, syncEnabledRef.current);
      } else {
        setPlan('free');
        setProfileDisplayName(null);
        setProfilePhotoUrl(null);
        syncQueue.clear();
      }
    });
    return () => {
      unsubSync();
      unsubAuth();
    };
  }, [isPrimaryWindow]);

  // Discover user apps + native health check on mount
  useEffect(() => {
    if (!isPrimaryWindow) return;
    void nativeHealthCheck();
    setScanningApps(true);
    void discoverUserApps()
      .then((list) => setInstalledApps(list))
      .finally(() => setScanningApps(false));
  }, [isPrimaryWindow]);

  // Keep Rust 400ms enforcement engine continuously synchronized with session, policies, and schedules
  useEffect(() => {
    if (!isPrimaryWindow) return;
    const locked = Boolean(activeSession && activeSession.difficulty === 'deep_focus');
    void setDeepFocusLock(locked);
    void configureShieldEnforcement(
      buildEnforcementPayload({
        active: Boolean(activeSession),
        paused: Boolean(activeSession?.paused),
        activePolicy: activeSession?.policy ?? policies[0] ?? null,
        policies,
        schedules,
        sessionTitle: activeSession?.title ?? '',
        remainingSec: activeSession?.remainingSec ?? 0,
        nextCooldownMin: activeSession?.nextCooldownMin ?? 15,
      }),
    );
    if (!activeSession) {
      void clearMonotonicSession();
      void updateTrayTooltip(t('brand'));
    }
  }, [isPrimaryWindow, activeSession, policies, schedules, t]);

  // Subscribe to real-time 400ms Rust shield interceptions & emergency overrides
  useEffect(() => {
    if (!isPrimaryWindow) return;
    let unlistenIntercept: (() => void) | null = null;
    let unlistenEmergency: (() => void) | null = null;

    void listenInterceptions((ev) => {
      setActiveSession((prev) =>
        prev
          ? {
              ...prev,
              interventionTarget: ev,
              interceptionsBlocked: prev.interceptionsBlocked + 1,
            }
          : prev,
      );
    }).then((fn) => {
      unlistenIntercept = fn;
    });

    void listenEmergencyOverride(() => {
      setActiveSession((prev) => {
        if (!prev) return null;
        const elapsedMin = Math.max(1, Math.round((prev.totalSec - prev.remainingSec) / 60));
        const rec: FocusSession = {
          id: `sess-${Date.now()}`,
          title: prev.title,
          policyId: prev.policy.id,
          policyName: prev.policy.name,
          difficulty: prev.difficulty,
          plannedMinutes: prev.plannedMinutes,
          actualMinutes: elapsedMin,
          interceptionsBlocked: prev.interceptionsBlocked,
          breaksTaken: prev.breaksTaken,
          completed: false,
          emergencyOverride: true,
          emergencyOverrideAt: new Date().toISOString(),
          startedAt: prev.startedAt,
          endedAt: new Date().toISOString(),
        };
        const nextList = [rec, ...loadSessions()];
        saveSessions(nextList);
        setSessions(nextList);
        return null;
      });
    }).then((fn) => {
      unlistenEmergency = fn;
    });

    return () => {
      unlistenIntercept?.();
      unlistenEmergency?.();
    };
  }, [isPrimaryWindow]);

  // Countdown tick
  useEffect(() => {
    if (!activeSession || activeSession.paused || activeSession.interventionTarget) return;
    const id = window.setInterval(() => {
      setActiveSession((prev) => {
        if (!prev || prev.paused || prev.interventionTarget) return prev;
        const nextRemaining = prev.remainingSec - 1;
        const minsLeft = Math.ceil(Math.max(0, nextRemaining) / 60);
        void syncNativeCapsule({
          active: true,
          title: prev.title,
          remainingSec: Math.max(0, nextRemaining),
          paused: false,
        });
        if (nextRemaining % 15 === 0 || nextRemaining <= 60) {
          void updateTrayTooltip(
            `${t('brand')} · ${formatLocaleNumber(locale, minsLeft, 0)} ${dx('minutesLeftSuffix')}`,
          );
        }
        if (nextRemaining <= 0) {
          const completedSession: FocusSession = {
            id: `sess-${Date.now()}`,
            title: prev.title,
            policyId: prev.policy.id,
            policyName: prev.policy.name,
            difficulty: prev.difficulty,
            plannedMinutes: prev.plannedMinutes,
            actualMinutes: prev.plannedMinutes,
            interceptionsBlocked: prev.interceptionsBlocked,
            breaksTaken: prev.breaksTaken,
            completed: true,
            startedAt: prev.startedAt,
            endedAt: new Date().toISOString(),
          };
          setSessions((list) => {
            const nextList = [completedSession, ...list];
            saveSessions(nextList);
            syncQueue.enqueue('sessions', nextList, user?.uid ?? null, syncEnabled);
            return nextList;
          });
          void clearMonotonicSession();
          void dismissShieldOverlay();
          if (soundEnabled) playCalmChime();
          void sendDesktopNotification(
            t('brand'),
            `${prev.title} — ${dx('sessionCompleteLabel')} (${formatLocaleNumber(locale, prev.plannedMinutes, 0)}${dx('minUnit')})`,
          );
          analyticsRef.current?.trackFunnel('session_complete', prev.difficulty);
          return null;
        }
        return { ...prev, remainingSec: nextRemaining };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession, user, syncEnabled, locale, t, dx, soundEnabled]);

  if (isCapsuleWindow) {
    return <CapsuleView locale={locale} />;
  }

  if (isShieldWindow) {
    return <StandaloneShieldWindow locale={locale} />;
  }

  const needsTosAcceptance = tosAcceptedVersion !== TOS_VERSION;

  const handleAcceptTerms = () => {
    const now = new Date().toISOString();
    try {
      localStorage.setItem(TOS_VERSION_KEY, TOS_VERSION);
      localStorage.setItem(TOS_ACCEPTED_AT_KEY, now);
    } catch {
      // ignore
    }
    setTosAcceptedVersion(TOS_VERSION);
    setTosAcceptedAt(now);
    setTermsReviewOpen(false);
    if (user) {
      void ensureUserProfile(getFirebaseDb(), user, {
        tosAcceptedVersion: TOS_VERSION,
        tosAcceptedAt: now,
      });
    }
  };

  const applyConsentChoice = (prefs: { preferences: boolean; analytics: boolean }) => {
    const saved = saveCookiePreferences(prefs);
    setCookiePrefs(saved);
    setConsentState(saved.analytics);
    analyticsRef.current?.setConsent(saved.analytics);
    if (user) {
      void ensureUserProfile(getFirebaseDb(), user, {
        analyticsConsent: saved.analytics,
        cookiePreferences: saved,
      });
    }
  };

  const handleRefreshApps = async () => {
    setScanningApps(true);
    try {
      const list = await discoverUserApps();
      setInstalledApps(list);
    } finally {
      setScanningApps(false);
    }
  };

  const handleSavePolicy = (pol: EnforcementPolicy) => {
    const exists = policies.some((p) => p.id === pol.id);
    const next = exists ? policies.map((p) => (p.id === pol.id ? pol : p)) : [pol, ...policies];
    setPolicies(next);
    savePolicies(next);
    syncQueue.enqueue('policies', next, user?.uid ?? null, syncEnabled);
    if (activeSession && activeSession.policy.id === pol.id) {
      setActiveSession((prev) => (prev ? { ...prev, policy: pol } : null));
    }
  };

  const handleDeletePolicy = (id: string) => {
    const next = policies.filter((p) => p.id !== id);
    if (next.length === 0) return;
    setPolicies(next);
    savePolicies(next);
    syncQueue.enqueue('policies', next, user?.uid ?? null, syncEnabled);
  };

  const handleToggleShieldAppFromInsights = (exeName: string) => {
    const targetPolicy = activeSession?.policy ?? policies[0];
    if (!targetPolicy) return;
    const key = exeName.trim().toLowerCase();
    const exists = targetPolicy.blockedProcesses.some((p) => p.trim().toLowerCase() === key);
    const nextBlocked = exists
      ? targetPolicy.blockedProcesses.filter((p) => p.trim().toLowerCase() !== key)
      : [...targetPolicy.blockedProcesses, exeName];
    handleSavePolicy({
      ...targetPolicy,
      blockedProcesses: nextBlocked,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleStartSession = (bp: SessionBlueprint) => {
    const pol = policies.find((p) => p.id === bp.policyId) ?? policies[0];
    const totalSec = bp.plannedMinutes * 60;
    void startMonotonicSession(totalSec);
    setActiveSession({
      title: bp.title,
      policy: pol,
      difficulty: bp.difficulty,
      plannedMinutes: bp.plannedMinutes,
      totalSec,
      remainingSec: totalSec,
      paused: false,
      interceptionsBlocked: 0,
      breaksTaken: 0,
      nextCooldownMin: 15,
      startedAt: new Date().toISOString(),
      interventionTarget: null,
    });
    analyticsRef.current?.trackFunnel('session_start', bp.difficulty);
  };

  const handleEndSession = (completed: boolean, emergencyOverride = false) => {
    if (!activeSession) return;
    const elapsedMin = Math.max(
      1,
      Math.round((activeSession.totalSec - activeSession.remainingSec) / 60),
    );
    const record: FocusSession = {
      id: `sess-${Date.now()}`,
      title: activeSession.title,
      policyId: activeSession.policy.id,
      policyName: activeSession.policy.name,
      difficulty: activeSession.difficulty,
      plannedMinutes: activeSession.plannedMinutes,
      actualMinutes: elapsedMin,
      interceptionsBlocked: activeSession.interceptionsBlocked,
      breaksTaken: activeSession.breaksTaken,
      completed,
      ...(emergencyOverride
        ? { emergencyOverride: true, emergencyOverrideAt: new Date().toISOString() }
        : {}),
      startedAt: activeSession.startedAt,
      endedAt: new Date().toISOString(),
    };
    const nextList = [record, ...sessions];
    setSessions(nextList);
    saveSessions(nextList);
    syncQueue.enqueue('sessions', nextList, user?.uid ?? null, syncEnabled);
    if (emergencyOverride) {
      void triggerEmergencyOverride();
    } else {
      void clearMonotonicSession();
      void dismissShieldOverlay();
    }
    setActiveSession(null);
  };

  const handleExportJson = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      appVersion: DESKTOP_APP_VERSION,
      account: user ? { uid: user.uid, email: user.email, plan } : { mode: 'local' },
      preferences: { theme, accent, locale, defaultDifficulty, launchAtStartup, soundEnabled },
      policies,
      schedules,
      sessions,
      telemetrySummary: analyticsRef.current?.getSummary() ?? null,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parry-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tabs: Array<{ id: DesktopTab; label: string; icon: React.ReactNode }> = [
    { id: 'focus', label: t('navFocus'), icon: <Target size={15} /> },
    { id: 'rules', label: v3('navRules'), icon: <ShieldCheck size={15} /> },
    { id: 'insights', label: v3('navInsights'), icon: <BarChart3 size={15} /> },
    { id: 'support', label: t('navSupport'), icon: <MessageSquare size={15} /> },
    { id: 'settings', label: t('navSettings'), icon: <Settings size={15} /> },
  ];

  const resolvedName =
    profileDisplayName ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    dx('memberFallback');
  const resolvedAvatar = profilePhotoUrl || user?.photoURL || null;

  const visibleOtaVersion = nativeUpdate?.version || runtimeOta?.version || null;
  const visibleOtaNotes = nativeUpdate?.notes || runtimeOta?.notes || '';
  const visibleOtaUrgency: UpdateUrgency = runtimeOta?.urgency ?? 'recommended';

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--canvas)' }}>
      {/* Custom Frameless Win11 40px Titlebar */}
      <div
        data-tauri-drag-region
        style={{
          position: 'relative',
          zIndex: 40,
          height: 40,
          padding: '0 12px 0 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: 'var(--s-low)',
          borderBottom: '1px solid var(--hairline)',
          userSelect: 'none',
        }}
      >
        <div data-tauri-drag-region style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <motion.span
            animate={{ rotate: activeSession ? [0, 4, -4, 0] : 0 }}
            transition={{ repeat: activeSession ? Infinity : 0, duration: 4.5, ease: 'easeInOut' }}
            style={{ color: 'var(--accent)', display: 'flex' }}
          >
            <ParryMark size={18} />
          </motion.span>
          <span data-tauri-drag-region style={{ fontWeight: 700, letterSpacing: '0.1em', fontSize: 12.5 }}>
            {t('brand')}
          </span>
          <span className="parry-badge tabular" style={{ height: 22, fontSize: 11 }}>
            <motion.span
              animate={{
                scale: [1, 1.4, 1],
                opacity: [0.78, 1, 0.78],
              }}
              transition={{
                repeat: Infinity,
                duration: activeSession ? 1.6 : 2.8,
                ease: 'easeInOut',
              }}
              style={{
                width: 6,
                height: 6,
                borderRadius: 9999,
                backgroundColor: activeSession ? 'var(--status-active)' : 'var(--accent)',
              }}
            />
            {activeSession
              ? t('activeFocusLabel')
              : syncState.pendingCount === 0
                ? t('syncedZeroPending')
                : `${formatLocaleNumber(locale, syncState.pendingCount, 0)} ${t('pendingUpdates')}`}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <LanguageSwitcher
            locale={locale}
            onChange={setLocale}
            compact
            ariaLabel={t('languageLabel')}
          />

          {authLoading ? (
            <div
              aria-busy="true"
              style={{ width: 80, height: 28, borderRadius: 9999, backgroundColor: 'var(--s-high)', opacity: 0.6 }}
            />
          ) : !user ? (
            <motion.button
              whileHover={{ y: -1, scale: 1.02 }}
              whileTap={TAP_PRESS}
              transition={SPRING_FAST}
              type="button"
              className="parry-btn parry-btn-tonal"
              onClick={() => setAccountOpen(true)}
              style={{ height: 28, padding: '0 10px', fontSize: 12 }}
            >
              <LogIn size={13} />
              <span>{t('signIn')}</span>
            </motion.button>
          ) : (
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={TAP_PRESS}
              transition={SPRING_FAST}
              type="button"
              className="parry-btn parry-btn-ghost"
              onClick={() => setAccountOpen(true)}
              style={{ height: 28, padding: '0 10px', fontSize: 12, gap: 6 }}
            >
              {resolvedAvatar ? (
                <img
                  src={resolvedAvatar}
                  alt=""
                  style={{ width: 18, height: 18, borderRadius: 9999, objectFit: 'cover' }}
                />
              ) : (
                <UserIcon size={13} />
              )}
              <span style={{ maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {resolvedName}
              </span>
            </motion.button>
          )}

          <motion.button
            whileTap={{ scale: 0.9 }}
            transition={SPRING_FAST}
            type="button"
            aria-label={t('minimizeLabel')}
            className="parry-btn parry-btn-ghost"
            style={{ width: 32, height: 28, padding: 0, borderRadius: 8 }}
            onClick={() => void minimizeMainWindow()}
          >
            <Minus size={13} />
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.9 }}
            transition={SPRING_FAST}
            type="button"
            aria-label={t('maximizeLabel')}
            className="parry-btn parry-btn-ghost"
            style={{ width: 32, height: 28, padding: 0, borderRadius: 8 }}
            onClick={() => void toggleMaximizeMainWindow()}
          >
            <Square size={12} />
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.9 }}
            transition={SPRING_FAST}
            type="button"
            aria-label={t('closeLabel')}
            className="parry-btn parry-btn-ghost"
            style={{ width: 32, height: 28, padding: 0, borderRadius: 8 }}
            onClick={() => void closeMainWindow()}
          >
            <X size={13} />
          </motion.button>
        </div>
      </div>

      {/* Live OTA Update Banner pushed via /system_config/runtime or latest.json */}
      {!otaDismissed && visibleOtaVersion && (
        <UpdaterBanner
          visibleVersion={visibleOtaVersion}
          releaseNotes={visibleOtaNotes}
          urgency={visibleOtaUrgency}
          nativeUpdate={nativeUpdate}
          locale={locale}
          onDismiss={() => setOtaDismissed(true)}
        />
      )}

      {/* Centered Motion LayoutId Sliding Capsule Navigation (recedes calmly during active focus) */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          padding: '18px 24px 4px',
          overflowX: 'auto',
          opacity: activeSession && !activeSession.paused && tab === 'focus' ? 0.78 : 1,
          transition: 'opacity 220ms var(--ease-effect)',
        }}
      >
        <nav className="parry-tabs" aria-label={dx('workspaceNavLabel')}>
          {tabs.map((item) => {
            const isActive = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className="parry-tab-btn"
                data-active={isActive}
                onClick={() => setTab(item.id)}
                style={{ position: 'relative' }}
              >
                {isActive && (
                  <motion.span
                    layoutId="desktop-nav-pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 9999,
                      backgroundColor: 'var(--s-high)',
                      border: '1px solid var(--hairline-strong)',
                      zIndex: 0,
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  {item.icon}
                  <span>{item.label}</span>
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Main Workspace Canvas */}
      <main style={{ flex: 1, maxWidth: 1140, width: '100%', margin: '0 auto', padding: '24px 32px 36px' }}>
        <AnimatePresence mode="wait">
          {tab === 'focus' && (
            <motion.div
              key="focus"
              variants={PAGE_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={SPRING_DEFAULT}
            >
              <FocusWorkspace
                policies={policies}
                activeSession={activeSession}
                locale={locale}
                t={t}
                onStartSession={handleStartSession}
                onTogglePause={() =>
                  setActiveSession((prev) => (prev ? { ...prev, paused: !prev.paused } : null))
                }
                onTakeBreak={(minutes) => {
                  void snoozeShieldEnforcement(minutes);
                  setActiveSession((prev) =>
                    prev
                      ? {
                          ...prev,
                          paused: true,
                          breaksTaken: prev.breaksTaken + 1,
                          nextCooldownMin: Math.min(30, prev.nextCooldownMin + 15),
                        }
                      : null,
                  );
                  void sendDesktopNotification(
                    t('brand'),
                    `${dx('breakStartedLabel')} (${formatLocaleNumber(locale, minutes, 0)}${dx('minUnit')})`,
                  );
                }}
                onEndSession={handleEndSession}
                onDetachCapsule={() => {
                  if (!activeSession) return;
                  void detachNativeCapsule({
                    active: true,
                    title: activeSession.title,
                    remainingSec: activeSession.remainingSec,
                    paused: activeSession.paused,
                  });
                }}
                onTriggerIntervention={(targetProcess) => {
                  const matchedApp = installedApps.find(
                    (a) => a.exeName.toLowerCase() === targetProcess.toLowerCase(),
                  );
                  setActiveSession((prev) =>
                    prev
                      ? {
                          ...prev,
                          interventionTarget: {
                            appId: matchedApp?.id || targetProcess.toLowerCase(),
                            appName: matchedApp?.name || targetProcess.replace(/\.exe$/i, ''),
                            exeName: matchedApp?.exeName || targetProcess,
                            iconDataUrl: matchedApp?.iconDataUrl ?? null,
                            windowTitle: '',
                            difficulty: prev.difficulty,
                            remainingSec: prev.remainingSec,
                            nextCooldownMin: prev.nextCooldownMin,
                            timestamp: new Date().toISOString(),
                          },
                          interceptionsBlocked: prev.interceptionsBlocked + 1,
                        }
                      : null,
                  );
                }}
                onResolveIntervention={(action, mins) => {
                  if (action === 'emergency') {
                    handleEndSession(false, true);
                    return;
                  }
                  if (action === 'break') {
                    void snoozeShieldEnforcement(mins ?? 5);
                  } else {
                    void dismissShieldOverlay();
                  }
                  setActiveSession((prev) =>
                    prev
                      ? {
                          ...prev,
                          interventionTarget: null,
                          breaksTaken: action === 'break' ? prev.breaksTaken + 1 : prev.breaksTaken,
                          nextCooldownMin:
                            action === 'break'
                              ? Math.min(30, prev.nextCooldownMin + 15)
                              : prev.nextCooldownMin,
                          paused: action === 'break' ? true : prev.paused,
                        }
                      : null,
                  );
                }}
              />
            </motion.div>
          )}

          {tab === 'rules' && (
            <motion.div
              key="rules"
              variants={PAGE_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={SPRING_DEFAULT}
            >
              <RulesView
                policies={policies}
                schedules={schedules}
                apps={installedApps}
                scanningApps={scanningApps}
                locale={locale}
                t={t}
                onSavePolicy={handleSavePolicy}
                onDeletePolicy={handleDeletePolicy}
                onSaveSchedules={(next) => {
                  setSchedules(next);
                  saveSchedules(next);
                  syncQueue.enqueue('schedules', next, user?.uid ?? null, syncEnabled);
                }}
                onRefreshApps={() => void handleRefreshApps()}
              />
            </motion.div>
          )}

          {tab === 'insights' && (
            <motion.div
              key="insights"
              variants={PAGE_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={SPRING_DEFAULT}
            >
              <InsightsView
                locale={locale}
                activePolicy={activeSession?.policy ?? policies[0] ?? null}
                sessions={sessions}
                t={t}
                onToggleShieldApp={(exeName) => handleToggleShieldAppFromInsights(exeName)}
              />
            </motion.div>
          )}

          {tab === 'support' && (
            <motion.div
              key="support"
              variants={PAGE_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={SPRING_DEFAULT}
            >
              <SupportView
                user={user}
                sessions={sessions}
                policies={policies}
                schedules={schedules}
                plan={plan}
                locale={locale}
                theme={theme}
                accent={accent}
                syncEnabled={syncEnabled}
                syncState={syncState}
                t={t}
              />
            </motion.div>
          )}

          {tab === 'settings' && (
            <motion.div
              key="settings"
              variants={PAGE_VARIANTS}
              initial="initial"
              animate="animate"
              exit="exit"
              transition={SPRING_DEFAULT}
            >
              <SettingsView
                theme={theme}
                accent={accent}
                locale={locale}
                defaultDifficulty={defaultDifficulty}
                analyticsConsent={consentState === true}
                launchAtStartup={launchAtStartup}
                soundEnabled={soundEnabled}
                tosAcceptedAt={tosAcceptedAt}
                diagnosticsFallback={{
                  shieldEnforcing: Boolean(activeSession && !activeSession.paused),
                  blockedAppsCount: (activeSession?.policy ?? policies[0])?.blockedProcesses.length ?? 0,
                  blockedKeywordsCount: (activeSession?.policy ?? policies[0])?.blockedTitleKeywords?.length ?? 0,
                  alwaysAllowedCount: (activeSession?.policy ?? policies[0])?.alwaysAllowedExes?.length ?? 0,
                  schedulesEnabledCount: schedules.filter((s) => s.enabled).length,
                }}
                t={t}
                onChangeTheme={setTheme}
                onChangeAccent={setAccent}
                onChangeLocale={setLocale}
                onChangeDefaultDifficulty={setDefaultDifficulty}
                onToggleAnalytics={(allowed) => {
                  applyConsentChoice({
                    preferences: cookiePrefs.preferences,
                    analytics: allowed,
                  });
                }}
                onToggleStartup={(next) => {
                  setStartupState(next);
                  localStorage.setItem('parry_launch_startup', String(next));
                  void setLaunchAtStartup(next);
                }}
                onToggleSound={(next) => {
                  setSoundEnabled(next);
                  localStorage.setItem('parry_sound_enabled', String(next));
                }}
                onCheckUpdates={async () => {
                  const upd = await checkForNativeUpdate();
                  if (upd) {
                    setNativeUpdate(upd);
                    return `${t('updateAvailable')} · v${upd.version}`;
                  }
                  return t('upToDate');
                }}
                onOpenAccount={() => setAccountOpen(true)}
                onOpenTerms={() => setTermsReviewOpen(true)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <AccountPanel
        open={accountOpen}
        user={user}
        plan={plan}
        theme={theme}
        accent={accent}
        locale={locale}
        defaultDifficulty={defaultDifficulty}
        syncEnabled={syncEnabled}
        syncState={syncState}
        analyticsConsent={consentState === true}
        t={t}
        onClose={() => setAccountOpen(false)}
        onChangeTheme={setTheme}
        onChangeDefaultDifficulty={setDefaultDifficulty}
        onToggleSync={(next) => {
          setSyncEnabled(next);
          if (!next) syncQueue.clear();
        }}
        onToggleAnalytics={(allowed) => {
          applyConsentChoice({
            preferences: cookiePrefs.preferences,
            analytics: allowed,
          });
        }}
        onExportJson={handleExportJson}
        onContinueLocally={() => syncQueue.clear()}
        onProfileUpdated={(patch) => {
          if (patch.displayName !== undefined) setProfileDisplayName(patch.displayName);
          if (patch.photoURL !== undefined) setProfilePhotoUrl(patch.photoURL);
        }}
      />

      {(needsTosAcceptance || termsReviewOpen) && (
        <TermsModal
          open={true}
          blocking={needsTosAcceptance}
          locale={locale}
          acceptedAt={tosAcceptedAt}
          t={t}
          onChangeLocale={setLocale}
          onAccept={handleAcceptTerms}
          onClose={() => setTermsReviewOpen(false)}
        />
      )}

      <ConsentBanner
        visible={!needsTosAcceptance && !termsReviewOpen && consentState === null}
        t={t}
        onAllow={() => applyConsentChoice({ preferences: true, analytics: true })}
        onEssential={() => applyConsentChoice({ preferences: false, analytics: false })}
        onCustomize={() => setCookieModalOpen(true)}
      />

      <CookiePreferencesModal
        open={cookieModalOpen}
        preferences={cookiePrefs}
        t={t}
        onSave={(next) => applyConsentChoice(next)}
        onClose={() => setCookieModalOpen(false)}
      />
    </div>
  );
}
