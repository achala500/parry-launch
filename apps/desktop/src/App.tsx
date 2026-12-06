import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ConsentBanner,
  IconCalendar,
  IconClose,
  IconFocus,
  IconSettings,
  IconShield,
  IconTelemetry,
  IconUser,
  ParryAnalyticsEngine,
  ParryMark,
  applyAppearanceToDom,
  createTranslator,
  detectBrowserLocale,
  doc,
  getDoc,
  getFirebaseAuth,
  getFirebaseDb,
  onAuthStateChanged,
  type AccentPreset,
  type EnforcementPolicy,
  type FocusSchedule,
  type FocusSession,
  type Locale,
  type PlanTier,
  type ProcessEntry,
  type SessionBlueprint,
  type SessionDifficulty,
  type SyncQueueState,
  type ThemeMode,
  type User,
} from '@parry/shared';
import {
  checkForNativeUpdate,
  clearMonotonicSession,
  closeMainWindow,
  detachNativeCapsule,
  minimizeMainWindow,
  nativeHealthCheck,
  pollForegroundWindow,
  scanNativeProcesses,
  sendDesktopNotification,
  setDeepFocusLock,
  setLaunchAtStartup,
  startMonotonicSession,
  syncNativeCapsule,
  toggleMaximizeMainWindow,
  updateTrayTooltip,
  type UpdateInfo,
} from './bridge';
import {
  isWalkthroughDone,
  loadPolicies,
  loadSchedules,
  loadSessions,
  savePolicies,
  saveSchedules,
  saveSessions,
  setWalkthroughDone,
} from './store';
import { syncQueue } from './syncQueue';
import { BootSplash, type BootStep } from './components/BootSplash';
import { CapsuleView } from './components/CapsuleView';
import { FocusWorkspace, type ActiveSessionState } from './components/FocusWorkspace';
import { PoliciesView } from './components/PoliciesView';
import { SchedulesView } from './components/SchedulesView';
import { TelemetryView } from './components/TelemetryView';
import { SettingsView } from './components/SettingsView';
import { AccountPanel } from './components/AccountPanel';
import { WalkthroughModal } from './components/WalkthroughModal';
import { UpdaterToast } from './components/UpdaterToast';

type DesktopTab = 'focus' | 'policies' | 'schedules' | 'telemetry' | 'settings';
const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export function App() {
  const isCapsuleWindow = useMemo(
    () => new URLSearchParams(window.location.search).get('view') === 'capsule',
    [],
  );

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
  const t = useMemo(() => createTranslator(locale), [locale]);

  const [tab, setTab] = useState<DesktopTab>('focus');
  const [policies, setPolicies] = useState<EnforcementPolicy[]>(() => loadPolicies());
  const [schedules, setSchedules] = useState<FocusSchedule[]>(() => loadSchedules());
  const [sessions, setSessions] = useState<FocusSession[]>(() => loadSessions());
  const [processes, setProcesses] = useState<ProcessEntry[]>([]);
  const [scanning, setScanning] = useState(false);

  const [activeSession, setActiveSession] = useState<ActiveSessionState | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [plan, setPlan] = useState<PlanTier>('free');
  const [syncEnabled, setSyncEnabled] = useState(true);
  const [syncState, setSyncState] = useState<SyncQueueState>(() => syncQueue.getState());
  const [accountOpen, setAccountOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);

  const [bootSteps, setBootSteps] = useState<BootStep[]>([
    { id: 'engine', labelKey: 'bootEngine', status: 'running' },
    { id: 'monitor', labelKey: 'bootMonitor', status: 'pending' },
    { id: 'session', labelKey: 'bootSession', status: 'pending' },
    { id: 'updater', labelKey: 'bootUpdater', status: 'pending' },
  ]);
  const [bootDone, setBootDone] = useState(isCapsuleWindow);
  const [bootFading, setBootFading] = useState(false);

  const analyticsRef = useRef<ParryAnalyticsEngine | null>(null);
  const [consentState, setConsentState] = useState<boolean | null>(null);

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

  // Consent-based pointer & interaction diagnostics (strictly inside PARRY windows)
  useEffect(() => {
    if (isCapsuleWindow) return;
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
  }, [isCapsuleWindow]);

  useEffect(() => {
    analyticsRef.current?.notifyRouteChange(`/desktop/${tab}`);
  }, [tab]);

  // Periodic 6-hour silent OTA check
  useEffect(() => {
    if (isCapsuleWindow) return;
    const id = window.setInterval(() => {
      void checkForNativeUpdate().then((upd) => {
        if (upd) setUpdateInfo(upd);
      });
    }, SIX_HOURS_MS);
    return () => window.clearInterval(id);
  }, [isCapsuleWindow]);

  useEffect(() => {
    if (isCapsuleWindow) return;
    const unsubSync = syncQueue.subscribe(setSyncState);
    const unsubAuth = onAuthStateChanged(getFirebaseAuth(), async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          const snap = await getDoc(doc(getFirebaseDb(), 'users', nextUser.uid));
          if (snap.exists()) {
            const data = snap.data();
            if (data.plan) setPlan(data.plan as PlanTier);
            if (data.locale) setLocale(data.locale as Locale);
            if (data.theme) setTheme(data.theme as ThemeMode);
            if (data.accent) setAccent(data.accent as AccentPreset);
            if (data.defaultDifficulty) setDefaultDifficulty(data.defaultDifficulty as SessionDifficulty);
          }
        } catch {
          // offline
        }
        void syncQueue.flush(nextUser.uid, syncEnabled);
      } else {
        setPlan('free');
        syncQueue.clear();
      }
    });
    return () => {
      unsubSync();
      unsubAuth();
    };
  }, [isCapsuleWindow, syncEnabled]);

  // Boot sequence
  useEffect(() => {
    if (isCapsuleWindow) return;
    let cancelled = false;
    const mark = (id: BootStep['id'], status: BootStep['status']) => {
      setBootSteps((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
    };

    const runBoot = async () => {
      await nativeHealthCheck();
      if (cancelled) return;
      mark('engine', 'done');
      mark('monitor', 'running');

      const allBlocked = policies.flatMap((p) => (p.enabled ? p.blockedProcesses : []));
      const procs = await scanNativeProcesses(allBlocked).catch(() => []);
      if (cancelled) return;
      setProcesses(procs);
      mark('monitor', 'done');
      mark('session', 'running');

      await new Promise((r) => setTimeout(r, 100));
      if (cancelled) return;
      mark('session', 'done');
      mark('updater', 'running');

      const upd = await checkForNativeUpdate().catch(() => null);
      if (cancelled) return;
      if (upd) setUpdateInfo(upd);
      mark('updater', 'done');

      setBootFading(true);
      window.setTimeout(() => {
        if (!cancelled) {
          setBootDone(true);
          if (!isWalkthroughDone()) setWalkthroughOpen(true);
        }
      }, 260);
    };

    void runBoot();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCapsuleWindow]);

  useEffect(() => {
    const locked = Boolean(activeSession && activeSession.difficulty === 'deep_focus');
    void setDeepFocusLock(locked);
    if (!activeSession) {
      void clearMonotonicSession();
      void updateTrayTooltip('PARRY');
    }
  }, [activeSession]);

  useEffect(() => {
    if (!activeSession || activeSession.paused || activeSession.interventionTarget) return;
    const pollId = window.setInterval(() => {
      void pollForegroundWindow(activeSession.policy.blockedProcesses, true).then((fg) => {
        if (fg?.blocked) {
          setActiveSession((prev) =>
            prev
              ? {
                  ...prev,
                  interventionTarget: fg.processName || fg.title,
                  interceptionsBlocked: prev.interceptionsBlocked + 1,
                }
              : null,
          );
        }
      });
    }, 2500);
    return () => window.clearInterval(pollId);
  }, [activeSession]);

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
          void updateTrayTooltip(`PARRY · ${minsLeft}m left`);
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
          void sendDesktopNotification('PARRY', `${prev.title} completed (${prev.plannedMinutes}m).`);
          analyticsRef.current?.trackFunnel('session_complete', prev.difficulty);
          return null;
        }
        return { ...prev, remainingSec: nextRemaining };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeSession, user, syncEnabled]);

  const tabRefs = useRef<Record<DesktopTab, HTMLButtonElement | null>>({
    focus: null,
    policies: null,
    schedules: null,
    telemetry: null,
    settings: null,
  });
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number }>({ left: 4, width: 88 });

  useEffect(() => {
    const el = tabRefs.current[tab];
    if (el) setPillStyle({ left: el.offsetLeft, width: el.offsetWidth });
  }, [tab, locale, bootDone]);

  if (isCapsuleWindow) {
    return <CapsuleView locale={locale} />;
  }

  const handleScanProcesses = async () => {
    setScanning(true);
    try {
      const blocked = policies.flatMap((p) => (p.enabled ? p.blockedProcesses : []));
      const list = await scanNativeProcesses(blocked);
      setProcesses(list);
      analyticsRef.current?.trackFeature('scan_processes', list.length);
    } finally {
      setScanning(false);
    }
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
    void updateTrayTooltip(`PARRY · ${bp.plannedMinutes}m left`);
    analyticsRef.current?.trackFunnel('session_start', bp.difficulty);
  };

  const handleEndSession = (completed: boolean) => {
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
      startedAt: activeSession.startedAt,
      endedAt: new Date().toISOString(),
    };
    const nextList = [record, ...sessions];
    setSessions(nextList);
    saveSessions(nextList);
    syncQueue.enqueue('sessions', nextList, user?.uid ?? null, syncEnabled);
    void clearMonotonicSession();
    setActiveSession(null);
  };

  const handleExportJson = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      account: user ? { uid: user.uid, email: user.email, plan } : { mode: 'local' },
      preferences: { theme, accent, locale, defaultDifficulty, launchAtStartup },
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
    { id: 'focus', label: t('navFocus'), icon: <IconFocus size={15} /> },
    { id: 'policies', label: t('navPolicies'), icon: <IconShield size={15} /> },
    { id: 'schedules', label: t('navSchedules'), icon: <IconCalendar size={15} /> },
    { id: 'telemetry', label: t('navTelemetry'), icon: <IconTelemetry size={15} /> },
    { id: 'settings', label: t('navSettings'), icon: <IconSettings size={15} /> },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--canvas)' }}>
      {!bootDone && <BootSplash steps={bootSteps} fading={bootFading} t={t} />}

      {/* Custom Frameless Win11 40px Titlebar */}
      <div
        data-tauri-drag-region
        style={{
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
          <span style={{ color: 'var(--accent)', display: 'flex' }}>
            <ParryMark size={18} />
          </span>
          <span data-tauri-drag-region style={{ fontWeight: 700, letterSpacing: '0.1em', fontSize: 12.5 }}>
            {t('brand')}
          </span>
          <span className="parry-badge tabular" style={{ height: 22, fontSize: 11 }}>
            <span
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
                : `${syncState.pendingCount} ${t('pendingUpdates')}`}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            data-track-id="desktop-account-chip"
            onClick={() => setAccountOpen(true)}
            style={{ height: 28, padding: '0 10px', fontSize: 12 }}
          >
            <IconUser size={13} />
            <span>{user ? user.displayName || user.email?.split('@')[0] : t('localMode')}</span>
          </button>

          <button type="button" aria-label="Minimize" className="parry-btn parry-btn-ghost" style={{ width: 32, height: 28, padding: 0, borderRadius: 8 }} onClick={() => void minimizeMainWindow()}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path d="M5 12H19" />
            </svg>
          </button>
          <button type="button" aria-label="Maximize" className="parry-btn parry-btn-ghost" style={{ width: 32, height: 28, padding: 0, borderRadius: 8 }} onClick={() => void toggleMaximizeMainWindow()}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <rect x="5" y="5" width="14" height="14" rx="2" />
            </svg>
          </button>
          <button type="button" aria-label="Close" className="parry-btn parry-btn-ghost" style={{ width: 32, height: 28, padding: 0, borderRadius: 8 }} onClick={() => void closeMainWindow()}>
            <IconClose size={13} />
          </button>
        </div>
      </div>

      {/* Centered Sliding Tonal Capsule Navigation */}
      <div style={{ display: 'flex', justifyContent: 'center', padding: '18px 24px 4px' }}>
        <nav className="parry-tabs" aria-label="Workspace navigation">
          <div className="parry-tab-pill" style={{ width: pillStyle.width, transform: `translateX(${pillStyle.left}px)` }} />
          {tabs.map((item) => (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[item.id] = el;
              }}
              type="button"
              className="parry-tab-btn"
              data-active={tab === item.id}
              data-track-id={`desktop-tab-${item.id}`}
              onClick={() => setTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>

      {/* Main Workspace Canvas */}
      <main style={{ flex: 1, maxWidth: 1140, width: '100%', margin: '0 auto', padding: '24px 32px 36px' }}>
        {tab === 'focus' && (
          <FocusWorkspace
            policies={policies}
            activeSession={activeSession}
            t={t}
            onStartSession={handleStartSession}
            onTogglePause={() => setActiveSession((prev) => (prev ? { ...prev, paused: !prev.paused } : null))}
            onTakeBreak={(minutes) => {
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
              void sendDesktopNotification('PARRY', `${minutes}m break started.`);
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
            onTriggerIntervention={(targetProcess) =>
              setActiveSession((prev) =>
                prev
                  ? {
                      ...prev,
                      interventionTarget: targetProcess,
                      interceptionsBlocked: prev.interceptionsBlocked + 1,
                    }
                  : null,
              )
            }
            onResolveIntervention={(action) =>
              setActiveSession((prev) =>
                prev
                  ? {
                      ...prev,
                      interventionTarget: null,
                      breaksTaken: action === 'break' ? prev.breaksTaken + 1 : prev.breaksTaken,
                      nextCooldownMin: action === 'break' ? Math.min(30, prev.nextCooldownMin + 15) : prev.nextCooldownMin,
                      paused: action === 'break' ? true : prev.paused,
                    }
                  : null,
              )
            }
          />
        )}

        {tab === 'policies' && (
          <PoliciesView
            policies={policies}
            processes={processes}
            scanning={scanning}
            t={t}
            onSavePolicy={(pol) => {
              const exists = policies.some((p) => p.id === pol.id);
              const next = exists ? policies.map((p) => (p.id === pol.id ? pol : p)) : [pol, ...policies];
              setPolicies(next);
              savePolicies(next);
              syncQueue.enqueue('policies', next, user?.uid ?? null, syncEnabled);
            }}
            onDeletePolicy={(id) => {
              const next = policies.filter((p) => p.id !== id);
              if (next.length === 0) return;
              setPolicies(next);
              savePolicies(next);
              syncQueue.enqueue('policies', next, user?.uid ?? null, syncEnabled);
            }}
            onScanProcesses={() => void handleScanProcesses()}
          />
        )}

        {tab === 'schedules' && (
          <SchedulesView
            schedules={schedules}
            policies={policies}
            t={t}
            onSaveSchedules={(next) => {
              setSchedules(next);
              saveSchedules(next);
              syncQueue.enqueue('schedules', next, user?.uid ?? null, syncEnabled);
            }}
          />
        )}

        {tab === 'telemetry' && (
          <TelemetryView sessions={sessions} locale={locale} t={t} onStartFocus={() => setTab('focus')} />
        )}

        {tab === 'settings' && (
          <SettingsView
            theme={theme}
            accent={accent}
            locale={locale}
            analyticsConsent={consentState === true}
            launchAtStartup={launchAtStartup}
            t={t}
            onChangeTheme={setTheme}
            onChangeAccent={setAccent}
            onChangeLocale={setLocale}
            onToggleAnalytics={(allowed) => {
              analyticsRef.current?.setConsent(allowed);
              setConsentState(allowed);
            }}
            onToggleStartup={(next) => {
              setStartupState(next);
              localStorage.setItem('parry_launch_startup', String(next));
              void setLaunchAtStartup(next);
            }}
            onReplayWalkthrough={() => {
              setWalkthroughDone(false);
              setWalkthroughOpen(true);
            }}
            onCheckUpdates={async () => {
              const upd = await checkForNativeUpdate();
              if (upd) {
                setUpdateInfo(upd);
                return `Update v${upd.version} ready`;
              }
              return t('upToDate');
            }}
          />
        )}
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
          analyticsRef.current?.setConsent(allowed);
          setConsentState(allowed);
        }}
        onExportJson={handleExportJson}
        onContinueLocally={() => syncQueue.clear()}
      />

      <WalkthroughModal
        open={walkthroughOpen}
        isSignedIn={Boolean(user)}
        processes={processes}
        baselinePolicy={policies[0]}
        t={t}
        onScanProcesses={() => void handleScanProcesses()}
        onUpdateBaseline={(blocked) => {
          const next = policies.map((p, idx) =>
            idx === 0 ? { ...p, blockedProcesses: blocked, updatedAt: new Date().toISOString() } : p,
          );
          setPolicies(next);
          savePolicies(next);
        }}
        onOpenAuth={() => setAccountOpen(true)}
        onStepChange={(s) => analyticsRef.current?.trackFunnel('walkthrough_step', `step_${s}`)}
        onFinish={() => {
          setWalkthroughDone(true);
          setWalkthroughOpen(false);
        }}
      />

      <UpdaterToast update={updateInfo} t={t} onDismiss={() => setUpdateInfo(null)} />

      <ConsentBanner
        visible={bootDone && !walkthroughOpen && consentState === null}
        t={t}
        onAllow={() => {
          analyticsRef.current?.setConsent(true);
          setConsentState(true);
        }}
        onEssential={() => {
          analyticsRef.current?.setConsent(false);
          setConsentState(false);
        }}
      />
    </div>
  );
}
