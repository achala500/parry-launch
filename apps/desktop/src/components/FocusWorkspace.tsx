import { useMemo, useRef, useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ExternalLink, Lock, Pause, Play, ShieldAlert, Square } from 'lucide-react';
import {
  OpticalPrismCanvas,
  SPRING_DEFAULT,
  SPRING_FAST,
  TAP_PRESS,
  formatLocaleNumber,
  type EnforcementPolicy,
  type InterceptionEvent,
  type Locale,
  type SessionBlueprint,
  type SessionDifficulty,
  type TranslateFn,
} from '@parry/shared';
import { createDesktopExtraTranslator } from '../desktopI18n';
import { createV3Translator } from '../v3Labels';
import { parseSessionIntent } from '../store';
import { ShieldOverlayCard } from './ShieldOverlayWindow';

export interface ActiveSessionState {
  title: string;
  policy: EnforcementPolicy;
  difficulty: SessionDifficulty;
  plannedMinutes: number;
  totalSec: number;
  remainingSec: number;
  paused: boolean;
  interceptionsBlocked: number;
  breaksTaken: number;
  nextCooldownMin: number;
  startedAt: string;
  interventionTarget: InterceptionEvent | null;
}

interface FocusWorkspaceProps {
  policies: EnforcementPolicy[];
  activeSession: ActiveSessionState | null;
  locale: Locale;
  t: TranslateFn;
  onStartSession: (blueprint: SessionBlueprint) => void;
  onTogglePause: () => void;
  onTakeBreak: (minutes: number) => void;
  onEndSession: (completed: boolean, emergencyOverride?: boolean) => void;
  onDetachCapsule: () => void;
  onTriggerIntervention: (targetProcess: string) => void;
  onResolveIntervention: (action: 'return' | 'break' | 'emergency', breakMin?: number) => void;
}

const PRESETS_MIN = [25, 45, 60, 90];
const HOLD_EMERGENCY_MS = 10_000;

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function FocusWorkspace({
  policies,
  activeSession,
  locale,
  t,
  onStartSession,
  onTogglePause,
  onTakeBreak,
  onEndSession,
  onDetachCapsule,
  onTriggerIntervention,
  onResolveIntervention,
}: FocusWorkspaceProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const v3 = useMemo(() => createV3Translator(locale), [locale]);

  const [intentInput, setIntentInput] = useState('');
  const [minutes, setMinutes] = useState(50);
  const [difficulty, setDifficulty] = useState<SessionDifficulty>('timeout');
  const [policyId, setPolicyId] = useState(policies[0]?.id ?? '');

  const [holdingEmergency, setHoldingEmergency] = useState(false);
  const emergStartRef = useRef<number | null>(null);
  const emergRafRef = useRef<number | null>(null);
  const emergPillRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    return () => {
      if (emergRafRef.current !== null) cancelAnimationFrame(emergRafRef.current);
    };
  }, []);

  if (activeSession?.interventionTarget) {
    const elapsedPct =
      ((activeSession.totalSec - activeSession.remainingSec) / Math.max(1, activeSession.totalSec)) * 100;
    return (
      <ShieldOverlayCard
        interception={activeSession.interventionTarget}
        difficulty={activeSession.difficulty}
        remainingSec={activeSession.remainingSec}
        elapsedPct={elapsedPct}
        nextCooldownMin={activeSession.nextCooldownMin}
        locale={locale}
        t={t}
        onReturnToFocus={() => onResolveIntervention('return')}
        onTakeBreak={(mins) => onResolveIntervention('break', mins)}
        onEmergencyOverride={() => onResolveIntervention('emergency')}
      />
    );
  }

  const startEmergencyHold = () => {
    if (!activeSession || activeSession.difficulty !== 'deep_focus' || emergStartRef.current !== null) {
      return;
    }
    setHoldingEmergency(true);
    emergStartRef.current = performance.now();

    const step = (now: number) => {
      if (emergStartRef.current === null) return;
      const pct = Math.min(1, (now - emergStartRef.current) / HOLD_EMERGENCY_MS);
      emergPillRef.current?.style.setProperty('--hold-progress', pct.toFixed(4));
      if (pct >= 1) {
        emergStartRef.current = null;
        emergRafRef.current = null;
        setHoldingEmergency(false);
        emergPillRef.current?.style.setProperty('--hold-progress', '0');
        onEndSession(false, true);
        return;
      }
      emergRafRef.current = requestAnimationFrame(step);
    };
    emergRafRef.current = requestAnimationFrame(step);
  };

  const cancelEmergencyHold = () => {
    setHoldingEmergency(false);
    emergStartRef.current = null;
    if (emergRafRef.current !== null) {
      cancelAnimationFrame(emergRafRef.current);
      emergRafRef.current = null;
    }
    emergPillRef.current?.style.setProperty('--hold-progress', '0');
  };

  const selectedPolicy = policies.find((p) => p.id === policyId) ?? policies[0];
  const progress = activeSession
    ? (activeSession.totalSec - activeSession.remainingSec) / Math.max(1, activeSession.totalSec)
    : 0;

  const clockText = activeSession
    ? formatClock(activeSession.remainingSec)
    : formatClock(minutes * 60);

  const radius = 112;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - Math.min(1, Math.max(0, progress)));

  const handleComposerLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    if (intentInput.trim()) {
      const bp = parseSessionIntent(intentInput, policies, t('focusPlanningTitle'));
      onStartSession(bp);
      setIntentInput('');
      return;
    }
    onStartSession({
      title: selectedPolicy?.name || t('focusPlanningTitle'),
      plannedMinutes: minutes,
      difficulty,
      policyId: selectedPolicy?.id || '',
      waitingRoomSec: 8,
      recoveryIntervalSec: selectedPolicy?.recoveryIntervalSec ?? 300,
      targetProcesses: selectedPolicy?.blockedProcesses ?? [],
    });
  };

  const tierDesc =
    difficulty === 'deep_focus'
      ? t('difficultyDeepFocusDesc')
      : difficulty === 'timeout'
        ? t('difficultyTimeoutDesc')
        : t('difficultyStandardDesc');

  return (
    <motion.div
      className="parry-grid-12"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_DEFAULT}
    >
      {/* Left 7 Cols: Living Focus Orb Centerpiece */}
      <section
        className="parry-surface parry-grain col-span-7"
        style={{
          padding: 32,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 22,
          minHeight: 470,
        }}
      >
        <div
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span
            className={`parry-badge ${activeSession ? 'parry-badge-active' : 'parry-badge-accent'}`}
          >
            {activeSession ? activeSession.title : t('focusPlanningTitle')}
          </span>
          <AnimatePresence>
            {activeSession && (
              <motion.span
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={SPRING_FAST}
                className="parry-badge tabular"
              >
                {formatLocaleNumber(locale, activeSession.interceptionsBlocked, 0)}{' '}
                {t('interceptionsCount')}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* Living Focus Orb */}
        <motion.div
          animate={{ scale: activeSession && !activeSession.paused ? [1, 1.015, 1] : 1 }}
          transition={{
            repeat: activeSession && !activeSession.paused ? Infinity : 0,
            duration: 4,
            ease: 'easeInOut',
          }}
          style={{
            position: 'relative',
            width: 268,
            height: 268,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {activeSession && !activeSession.paused && (
            <motion.div
              aria-hidden="true"
              animate={{ scale: [0.96, 1.08, 0.96], opacity: [0.32, 0.08, 0.32] }}
              transition={{ repeat: Infinity, duration: 3.6, ease: 'easeInOut' }}
              style={{
                position: 'absolute',
                inset: -8,
                borderRadius: 9999,
                border: '1px solid var(--accent-border)',
                pointerEvents: 'none',
              }}
            />
          )}

          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: activeSession ? (activeSession.paused ? 0.55 : 0.92) : 0.72,
              pointerEvents: 'none',
            }}
          >
            <OpticalPrismCanvas
              size={224}
              active={Boolean(activeSession && !activeSession.paused)}
              paused={Boolean(activeSession?.paused)}
              difficulty={activeSession?.difficulty ?? difficulty}
              progress={progress}
            />
          </div>

          <svg width="268" height="268" viewBox="0 0 268 268" style={{ transform: 'rotate(-90deg)' }}>
            <defs>
              <linearGradient id="parryOrbArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--accent)" />
                <stop offset="100%" stopColor="var(--status-active)" />
              </linearGradient>
            </defs>
            <circle cx="134" cy="134" r={radius} fill="none" stroke="var(--s-high)" strokeWidth="7" />
            <circle
              cx="134"
              cy="134"
              r={radius}
              fill="none"
              stroke="url(#parryOrbArcGrad)"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={offset}
              style={{ transition: 'stroke-dashoffset 600ms var(--spring-fluid)' }}
            />
          </svg>

          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
            }}
          >
            <span
              className="tabular display-tight"
              style={{ fontSize: 48, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1 }}
            >
              {clockText}
            </span>
            <span style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 8 }}>
              {activeSession ? t('remainingTime') : selectedPolicy?.name}
            </span>
          </div>
        </motion.div>

        {/* Active vs Idle Primary Controls */}
        <AnimatePresence mode="wait">
          {!activeSession ? (
            <motion.div
              key="idle-controls"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING_FAST}
              style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}
            >
              <motion.button
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                type="button"
                className="parry-btn parry-btn-primary parry-btn-lg"
                onClick={handleComposerLaunch}
              >
                <Play size={16} />
                <span>{t('startSession')}</span>
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="active-controls"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={SPRING_FAST}
              style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, width: '100%' }}
            >
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                <motion.button
                  whileHover={{ y: -1, scale: 1.02 }}
                  whileTap={TAP_PRESS}
                  transition={SPRING_FAST}
                  type="button"
                  className="parry-btn parry-btn-tonal"
                  onClick={onDetachCapsule}
                >
                  <ExternalLink size={15} />
                  <span>{t('detachCapsule')}</span>
                </motion.button>

                {activeSession.difficulty !== 'deep_focus' && (
                  <>
                    <motion.button
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      type="button"
                      className="parry-btn"
                      onClick={onTogglePause}
                    >
                      {activeSession.paused ? <Play size={15} /> : <Pause size={15} />}
                      <span>{activeSession.paused ? t('resumeSession') : t('pauseSession')}</span>
                    </motion.button>
                    <motion.button
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      type="button"
                      className="parry-btn"
                      onClick={() => onTakeBreak(5)}
                    >
                      {t('takeBreak5m')}
                    </motion.button>
                    <motion.button
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      type="button"
                      className="parry-btn parry-btn-danger"
                      onClick={() => onEndSession(false)}
                    >
                      <Square size={14} />
                      <span>{t('endSession')}</span>
                    </motion.button>
                  </>
                )}

                {activeSession.difficulty === 'deep_focus' && (
                  <span className="parry-badge" style={{ height: 34 }}>
                    <Lock size={13} />
                    <span>{t('difficultyDeepFocus')}</span>
                  </span>
                )}

                <motion.button
                  whileTap={TAP_PRESS}
                  transition={SPRING_FAST}
                  type="button"
                  className="parry-btn"
                  onClick={() =>
                    onTriggerIntervention(activeSession.policy.blockedProcesses[0] || 'Discord.exe')
                  }
                >
                  <ShieldAlert size={14} />
                  <span>{t('testIntervention')}</span>
                </motion.button>
              </div>

              {/* Legal 10s Continuous Emergency Override Valve during Deep Focus */}
              {activeSession.difficulty === 'deep_focus' && (
                <motion.button
                  whileTap={{ scale: 0.985 }}
                  ref={emergPillRef}
                  type="button"
                  className="parry-btn parry-hold-pill"
                  data-holding={holdingEmergency}
                  onPointerDown={startEmergencyHold}
                  onPointerUp={cancelEmergencyHold}
                  onPointerLeave={cancelEmergencyHold}
                  onPointerCancel={cancelEmergencyHold}
                  style={{ minWidth: 244, height: 36, padding: '0 16px', fontSize: 12 }}
                >
                  <span className="parry-hold-fill" aria-hidden="true" />
                  <span>{holdingEmergency ? v3('emergencyValveHolding') : v3('emergencyValveLabel')}</span>
                </motion.button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Right 5 Cols: Focus Composer & Mode Tiers (recedes smoothly while active) */}
      <motion.aside
        animate={{ opacity: activeSession ? 0.65 : 1 }}
        transition={SPRING_FAST}
        className="parry-surface-low col-span-5"
        style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18, alignSelf: 'start' }}
      >
        <form onSubmit={handleComposerLaunch} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
              {t('focusComposerLabel')}
            </label>
            <input
              type="text"
              data-no-track="true"
              className="parry-input"
              placeholder={t('focusComposerPlaceholder')}
              value={intentInput}
              onChange={(e) => setIntentInput(e.target.value)}
            />
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
              <span>{t('durationMinutes')}</span>
              <span className="tabular" style={{ fontWeight: 600, color: 'var(--ink)' }}>
                {formatLocaleNumber(locale, minutes, 0)}
                {dx('minUnit')}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, marginBottom: 10 }}>
              {PRESETS_MIN.map((m) => {
                const selected = minutes === m;
                return (
                  <motion.button
                    key={m}
                    whileTap={TAP_PRESS}
                    transition={SPRING_FAST}
                    type="button"
                    className="parry-btn tabular"
                    style={{
                      position: 'relative',
                      height: 34,
                      color: selected ? 'var(--accent-text)' : 'var(--ink)',
                      borderColor: selected ? 'transparent' : 'var(--hairline-strong)',
                      backgroundColor: 'transparent',
                    }}
                    onClick={() => setMinutes(m)}
                  >
                    {selected && (
                      <motion.span
                        layoutId="focus-preset-pill"
                        transition={SPRING_FAST}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 'inherit',
                          backgroundColor: 'var(--accent-tonal)',
                          border: '1px solid var(--accent-border)',
                        }}
                      />
                    )}
                    <span style={{ position: 'relative', zIndex: 1 }}>
                      {formatLocaleNumber(locale, m, 0)}
                      {dx('minUnit')}
                    </span>
                  </motion.button>
                );
              })}
            </div>
            <input
              type="range"
              min={5}
              max={240}
              step={5}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent)' }}
              aria-label={t('durationMinutes')}
            />
          </div>

          <div>
            <div style={{ fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
              {t('difficultyLabel')}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
              {(
                [
                  { id: 'standard', label: t('difficultyStandard') },
                  { id: 'timeout', label: t('difficultyTimeout') },
                  { id: 'deep_focus', label: t('difficultyDeepFocus') },
                ] as const
              ).map((tier) => {
                const selected = difficulty === tier.id;
                return (
                  <motion.button
                    key={tier.id}
                    whileTap={TAP_PRESS}
                    transition={SPRING_FAST}
                    type="button"
                    className="parry-btn"
                    style={{
                      position: 'relative',
                      height: 34,
                      fontSize: 12.5,
                      color: selected ? 'var(--accent-text)' : 'var(--ink)',
                      borderColor: selected ? 'transparent' : 'var(--hairline-strong)',
                      backgroundColor: 'transparent',
                    }}
                    onClick={() => setDifficulty(tier.id)}
                  >
                    {selected && (
                      <motion.span
                        layoutId="focus-difficulty-pill"
                        transition={SPRING_FAST}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 'inherit',
                          backgroundColor: 'var(--accent-tonal)',
                          border: '1px solid var(--accent-border)',
                        }}
                      />
                    )}
                    <span style={{ position: 'relative', zIndex: 1 }}>{tier.label}</span>
                  </motion.button>
                );
              })}
            </div>
            <AnimatePresence mode="wait">
              <motion.p
                key={difficulty}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.5 }}
              >
                {tierDesc}
              </motion.p>
            </AnimatePresence>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
              {v3('ruleGroupTitle')}
            </label>
            <select
              data-no-track="true"
              className="parry-select"
              value={selectedPolicy?.id || ''}
              onChange={(e) => setPolicyId(e.target.value)}
            >
              {policies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatLocaleNumber(locale, p.blockedProcesses.length, 0)} {v3('shieldedAppsCount')})
                </option>
              ))}
            </select>
          </div>

          <motion.button
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={TAP_PRESS}
            transition={SPRING_FAST}
            type="submit"
            className="parry-btn parry-btn-primary parry-btn-lg"
          >
            {t('startSession')}
          </motion.button>
        </form>
      </motion.aside>
    </motion.div>
  );
}
