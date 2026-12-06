import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Lock, ShieldCheck } from 'lucide-react';
import {
  OpticalPrismCanvas,
  SPRING_DEFAULT,
  SPRING_FAST,
  TAP_PRESS,
  formatLocaleNumber,
  type InterceptionEvent,
  type Locale,
  type SessionDifficulty,
  type TranslateFn,
} from '@parry/shared';
import { createDesktopExtraTranslator } from '../desktopI18n';
import { createV3Translator } from '../v3Labels';
import { AppIconTile } from './AppIconTile';

interface ShieldOverlayCardProps {
  interception: InterceptionEvent;
  difficulty: SessionDifficulty;
  remainingSec: number;
  elapsedPct: number;
  nextCooldownMin: number;
  locale: Locale;
  t: TranslateFn;
  onReturnToFocus: () => void;
  onTakeBreak: (minutes: number) => void;
  onEmergencyOverride: () => void;
}

const BREATHE_SECONDS = 8;
const HOLD_BREAK_MS = 2500;
const HOLD_EMERGENCY_MS = 10_000;

function formatMmSs(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function ShieldOverlayCard({
  interception,
  difficulty,
  remainingSec,
  elapsedPct,
  nextCooldownMin,
  locale,
  t,
  onReturnToFocus,
  onTakeBreak,
  onEmergencyOverride,
}: ShieldOverlayCardProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const v3 = useMemo(() => createV3Translator(locale), [locale]);

  const [breatheLeft, setBreatheLeft] = useState(
    difficulty === 'timeout' ? BREATHE_SECONDS : 0,
  );
  const [holdingBreak, setHoldingBreak] = useState(false);
  const [holdingEmergency, setHoldingEmergency] = useState(false);

  const holdStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const breakPillRef = useRef<HTMLButtonElement | null>(null);

  const emergStartRef = useRef<number | null>(null);
  const emergRafRef = useRef<number | null>(null);
  const emergPillRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (difficulty !== 'timeout') {
      setBreatheLeft(0);
      return;
    }
    setBreatheLeft(BREATHE_SECONDS);
    const id = window.setInterval(() => {
      setBreatheLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [difficulty, interception.appId]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (emergRafRef.current !== null) cancelAnimationFrame(emergRafRef.current);
    };
  }, []);

  const startBreakHold = () => {
    if (breatheLeft > 0 || difficulty !== 'timeout' || holdStartRef.current !== null) return;
    setHoldingBreak(true);
    holdStartRef.current = performance.now();

    const step = (now: number) => {
      if (holdStartRef.current === null) return;
      const pct = Math.min(1, (now - holdStartRef.current) / HOLD_BREAK_MS);
      breakPillRef.current?.style.setProperty('--hold-progress', pct.toFixed(4));
      if (pct >= 1) {
        holdStartRef.current = null;
        rafRef.current = null;
        setHoldingBreak(false);
        breakPillRef.current?.style.setProperty('--hold-progress', '0');
        onTakeBreak(5);
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const cancelBreakHold = () => {
    setHoldingBreak(false);
    holdStartRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    breakPillRef.current?.style.setProperty('--hold-progress', '0');
  };

  const startEmergencyHold = () => {
    if (difficulty !== 'deep_focus' || emergStartRef.current !== null) return;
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
        onEmergencyOverride();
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

  const breatheRadius = 70;
  const breatheCirc = 2 * Math.PI * breatheRadius;
  const breatheProgress =
    difficulty === 'timeout' ? (BREATHE_SECONDS - breatheLeft) / BREATHE_SECONDS : 1;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={SPRING_DEFAULT}
      className="parry-surface parry-grain"
      style={{
        padding: '32px 28px',
        maxWidth: 500,
        margin: '0 auto',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 20,
      }}
    >
      {/* Intercepted App Identity & Session Countdown */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
        <span className="parry-badge parry-badge-accent tabular">
          {formatMmSs(remainingSec)} {dx('minutesLeftSuffix')}
        </span>
        <span className="parry-badge tabular">
          {formatLocaleNumber(locale, Math.round(elapsedPct), 0)}% {dx('elapsedLabel')}
        </span>
      </div>

      {/* Real Extracted Windows App Icon + Breathing Rings */}
      <div
        style={{
          position: 'relative',
          width: 176,
          height: 176,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <motion.div
          aria-hidden="true"
          animate={{ scale: [0.92, 1.15, 0.92], opacity: [0.32, 0.08, 0.32] }}
          transition={{ repeat: Infinity, duration: 3.8, ease: 'easeInOut' }}
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 9999,
            border: '1px solid var(--accent-border)',
            pointerEvents: 'none',
          }}
        />
        <motion.div
          aria-hidden="true"
          animate={{ scale: [1.06, 0.9, 1.06], opacity: [0.16, 0.4, 0.16] }}
          transition={{ repeat: Infinity, duration: 3.8, ease: 'easeInOut' }}
          style={{
            position: 'absolute',
            inset: 14,
            borderRadius: 9999,
            border: '1px solid var(--accent-border)',
            pointerEvents: 'none',
          }}
        />

        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: breatheLeft > 0 ? 0.65 : 0.45,
            pointerEvents: 'none',
          }}
        >
          <OpticalPrismCanvas
            size={152}
            active={breatheLeft > 0}
            difficulty={difficulty}
            progress={breatheProgress}
          />
        </div>

        <svg width="176" height="176" viewBox="0 0 176 176" style={{ transform: 'rotate(-90deg)' }}>
          <defs>
            <linearGradient id="parryShieldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="100%" stopColor="var(--status-active)" />
            </linearGradient>
          </defs>
          <circle cx="88" cy="88" r={breatheRadius} fill="none" stroke="var(--s-high)" strokeWidth="6" />
          <circle
            cx="88"
            cy="88"
            r={breatheRadius}
            fill="none"
            stroke="url(#parryShieldGrad)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={breatheCirc}
            strokeDashoffset={breatheCirc * (1 - breatheProgress)}
            style={{ transition: 'stroke-dashoffset 450ms var(--spring-fluid)' }}
          />
        </svg>

        <motion.div
          animate={{ y: [0, -2.5, 0] }}
          transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
          }}
        >
          <AppIconTile
            name={interception.appName || interception.exeName}
            iconDataUrl={interception.iconDataUrl}
            size={52}
          />
          {difficulty === 'timeout' && breatheLeft > 0 ? (
            <span className="tabular" style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink)' }}>
              {formatLocaleNumber(locale, breatheLeft, 0)}
              {dx('secUnit')} · {t('breatheCountdownLabel')}
            </span>
          ) : difficulty === 'deep_focus' ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: 'var(--ink-2)' }}>
              <Lock size={12} />
              <span>{t('difficultyDeepFocus')}</span>
            </span>
          ) : null}
        </motion.div>
      </div>

      <div>
        <h2 className="display-tight" style={{ margin: 0, fontSize: 21, fontWeight: 700 }}>
          {interception.appName || interception.exeName} {v3('shieldedNoticeSuffix')}
        </h2>
        <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>
          {difficulty === 'deep_focus' ? t('deepFocusLockedNotice') : t('interventionSubtitle')}
        </p>
      </div>

      {/* Primary Action: Calmly Return to Focus */}
      <motion.button
        whileHover={{ y: -2, scale: 1.02 }}
        whileTap={TAP_PRESS}
        transition={SPRING_FAST}
        type="button"
        className="parry-btn parry-btn-primary parry-btn-lg"
        style={{ width: '100%', maxWidth: 260 }}
        onClick={onReturnToFocus}
      >
        <ShieldCheck size={16} />
        <span>{t('returnToFocus')}</span>
      </motion.button>

      {/* Standard Tier Break */}
      {difficulty === 'standard' && (
        <div style={{ display: 'flex', gap: 10 }}>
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
            className="parry-btn"
            onClick={() => onTakeBreak(15)}
          >
            {t('takeBreak15m')}
          </motion.button>
        </div>
      )}

      {/* Timeout Tier 2.5s Tactile Hold */}
      {difficulty === 'timeout' && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
          <motion.button
            whileTap={{ scale: 0.985 }}
            ref={breakPillRef}
            type="button"
            className="parry-btn parry-btn-tonal parry-hold-pill"
            data-holding={holdingBreak}
            disabled={breatheLeft > 0}
            onPointerDown={startBreakHold}
            onPointerUp={cancelBreakHold}
            onPointerLeave={cancelBreakHold}
            onPointerCancel={cancelBreakHold}
            style={{ minWidth: 248, height: 42, padding: '0 18px' }}
          >
            <span className="parry-hold-fill" aria-hidden="true" />
            <span>{holdingBreak ? t('holdProgressingLabel') : t('holdToPauseLabel')}</span>
          </motion.button>
          <span className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
            {t('cooldownEscalationLabel')}: {formatLocaleNumber(locale, nextCooldownMin, 0)}
            {dx('minUnit')}
          </span>
        </div>
      )}

      {/* Deep Focus Legal 10s Continuous Emergency Override Valve */}
      {difficulty === 'deep_focus' && (
        <div style={{ width: '100%', borderTop: '1px solid var(--hairline)', paddingTop: 14, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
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
            style={{ minWidth: 260, height: 38, padding: '0 16px', fontSize: 12.5 }}
          >
            <span className="parry-hold-fill" aria-hidden="true" />
            <span>{holdingEmergency ? v3('emergencyValveHolding') : v3('emergencyValveLabel')}</span>
          </motion.button>
        </div>
      )}
    </motion.div>
  );
}
