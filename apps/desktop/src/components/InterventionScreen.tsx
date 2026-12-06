import { useEffect, useMemo, useRef, useState } from 'react';
import {
  IconLock,
  IconShield,
  formatLocaleNumber,
  type Locale,
  type SessionDifficulty,
  type TranslateFn,
} from '@parry/shared';
import { createDesktopExtraTranslator } from '../desktopI18n';

interface InterventionScreenProps {
  targetProcess: string;
  difficulty: SessionDifficulty;
  elapsedPct: number;
  nextCooldownMin: number;
  locale: Locale;
  t: TranslateFn;
  onReturnToFocus: () => void;
  onTakeBreak: (minutes: number) => void;
}

const BREATHE_SECONDS = 6;
const HOLD_DURATION_MS = 2500;

export function InterventionScreen({
  targetProcess,
  difficulty,
  elapsedPct,
  nextCooldownMin,
  locale,
  t,
  onReturnToFocus,
  onTakeBreak,
}: InterventionScreenProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const [breatheLeft, setBreatheLeft] = useState(
    difficulty === 'timeout' ? BREATHE_SECONDS : 0,
  );
  const [holding, setHolding] = useState(false);

  const holdStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const holdPillRef = useRef<HTMLButtonElement | null>(null);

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
  }, [difficulty]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const resetHoldVisual = () => {
    holdPillRef.current?.style.setProperty('--hold-progress', '0');
  };

  const startHold = () => {
    if (breatheLeft > 0 || difficulty !== 'timeout' || holdStartRef.current !== null) return;
    setHolding(true);
    holdStartRef.current = performance.now();

    const step = (now: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(1, elapsed / HOLD_DURATION_MS);
      holdPillRef.current?.style.setProperty('--hold-progress', pct.toFixed(4));

      if (pct >= 1) {
        holdStartRef.current = null;
        rafRef.current = null;
        setHolding(false);
        resetHoldVisual();
        onTakeBreak(5);
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  const cancelHold = () => {
    setHolding(false);
    holdStartRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    resetHoldVisual();
  };

  const breatheRadius = 74;
  const breatheCirc = 2 * Math.PI * breatheRadius;
  const breatheProgress =
    difficulty === 'timeout' ? (BREATHE_SECONDS - breatheLeft) / BREATHE_SECONDS : 1;

  return (
    <div
      className="parry-surface parry-enter"
      style={{
        padding: '40px 32px',
        maxWidth: 560,
        margin: '12px auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 24,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <span className="parry-badge parry-badge-accent tabular">{targetProcess}</span>
        <span className="parry-badge tabular">
          {formatLocaleNumber(locale, Math.round(elapsedPct), 0)}% {dx('elapsedLabel')}
        </span>
      </div>

      {/* Single Calm Breathing Halo (GPU-composited) */}
      <div
        style={{
          position: 'relative',
          width: 184,
          height: 184,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          aria-hidden="true"
          className={breatheLeft > 0 ? 'parry-orb-active' : undefined}
          style={{
            position: 'absolute',
            inset: 14,
            borderRadius: 9999,
            background:
              'radial-gradient(circle, var(--accent-tonal) 0%, rgba(59, 130, 246, 0.04) 64%, transparent 100%)',
            pointerEvents: 'none',
          }}
        />

        <svg width="184" height="184" viewBox="0 0 184 184" style={{ transform: 'rotate(-90deg)' }}>
          <defs>
            <linearGradient id="parryInterventionGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="100%" stopColor="var(--status-active)" />
            </linearGradient>
          </defs>
          <circle cx="92" cy="92" r={breatheRadius} fill="none" stroke="var(--s-high)" strokeWidth="6" />
          <circle
            cx="92"
            cy="92"
            r={breatheRadius}
            fill="none"
            stroke="url(#parryInterventionGrad)"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={breatheCirc}
            strokeDashoffset={breatheCirc * (1 - breatheProgress)}
            style={{ transition: 'stroke-dashoffset 450ms var(--spring-fluid)' }}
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
            gap: 2,
          }}
        >
          {difficulty === 'deep_focus' ? (
            <IconLock size={28} />
          ) : breatheLeft > 0 ? (
            <>
              <span className="tabular display-tight" style={{ fontSize: 36, fontWeight: 700 }}>
                {formatLocaleNumber(locale, breatheLeft, 0)}
                {dx('secUnit')}
              </span>
              <span style={{ fontSize: 12, color: 'var(--ink-2)' }}>{t('breatheCountdownLabel')}</span>
            </>
          ) : (
            <IconShield size={28} />
          )}
        </div>
      </div>

      <div>
        <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>
          {t('interventionTitle')}
        </h2>
        <p style={{ margin: '6px 0 0', fontSize: 13.5, color: 'var(--ink-2)' }}>
          {difficulty === 'deep_focus' ? t('deepFocusLockedNotice') : t('interventionSubtitle')}
        </p>
      </div>

      {/* Primary Return Action */}
      <button
        type="button"
        className="parry-btn parry-btn-primary parry-btn-lg"
        style={{ minWidth: 220 }}
        data-track-id="intervention-return-focus"
        onClick={onReturnToFocus}
      >
        <IconShield size={16} />
        {t('returnToFocus')}
      </button>

      {/* Mode-Specific Break Control (Zero Typing) */}
      {difficulty === 'standard' && (
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            type="button"
            className="parry-btn"
            data-track-id="intervention-break-5m"
            onClick={() => onTakeBreak(5)}
          >
            {t('takeBreak5m')}
          </button>
          <button
            type="button"
            className="parry-btn"
            data-track-id="intervention-break-15m"
            onClick={() => onTakeBreak(15)}
          >
            {t('takeBreak15m')}
          </button>
        </div>
      )}

      {difficulty === 'timeout' && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <button
            ref={holdPillRef}
            type="button"
            className="parry-btn parry-btn-tonal parry-hold-pill"
            data-holding={holding}
            disabled={breatheLeft > 0}
            data-track-id="intervention-tactile-hold"
            onPointerDown={startHold}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            onKeyDown={(e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                e.preventDefault();
                startHold();
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                cancelHold();
              }
            }}
            style={{ minWidth: 240, height: 44, padding: '0 20px' }}
          >
            <span className="parry-hold-fill" aria-hidden="true" />
            <span>{holding ? t('holdProgressingLabel') : t('holdToPauseLabel')}</span>
          </button>
          <span className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
            {t('cooldownEscalationLabel')}: {formatLocaleNumber(locale, nextCooldownMin, 0)}
            {dx('minUnit')}
          </span>
        </div>
      )}
    </div>
  );
}
