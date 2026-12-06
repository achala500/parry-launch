import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  IconCheck,
  IconRefresh,
  IconShield,
  type TranslateFn,
} from '@parry/shared';

const HOLD_DURATION_MS = 2500;

export interface CalmCheckInStudioProps {
  t: TranslateFn;
}

export function CalmCheckInStudio({ t }: CalmCheckInStudioProps) {
  const [holding, setHolding] = useState(false);
  const [completed, setCompleted] = useState(false);

  const pillRef = useRef<HTMLButtonElement | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, []);

  const setProgressVar = (value: number) => {
    if (pillRef.current) {
      pillRef.current.style.setProperty('--hold-progress', value.toFixed(4));
    }
  };

  const stopHold = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    holdStartRef.current = null;
    setHolding(false);
    setProgressVar(0);
  };

  const beginHold = () => {
    if (completed || holdStartRef.current !== null) return;
    setHolding(true);
    holdStartRef.current = performance.now();

    const tick = (now: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(1, elapsed / HOLD_DURATION_MS);
      setProgressVar(pct);

      if (pct >= 1) {
        holdStartRef.current = null;
        rafRef.current = null;
        setHolding(false);
        setCompleted(true);
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  const handleReset = () => {
    stopHold();
    setCompleted(false);
  };

  const handleKeyDown = (ev: React.KeyboardEvent<HTMLButtonElement>) => {
    if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) {
      ev.preventDefault();
      beginHold();
    }
  };

  const handleKeyUp = (ev: React.KeyboardEvent<HTMLButtonElement>) => {
    if (ev.key === ' ' || ev.key === 'Enter') {
      ev.preventDefault();
      stopHold();
    }
  };

  return (
    <div className="parry-grid-12" style={{ alignItems: 'stretch', gap: 24 }}>
      <div
        className="parry-surface col-span-5"
        style={{
          padding: 'clamp(24px, 3vw, 34px)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 20,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <span className="parry-badge parry-badge-accent">
              <IconShield size={13} />
              <span>{t('checkinEyebrow')}</span>
            </span>
          </div>

          <h2
            className="display-tight"
            style={{
              margin: 0,
              fontSize: 'clamp(26px, 3vw, 34px)',
              fontWeight: 700,
              lineHeight: 1.12,
              color: 'var(--ink)',
            }}
          >
            {t('checkinTitle')}
          </h2>

          <p
            style={{
              margin: 0,
              fontSize: 15,
              color: 'var(--ink-2)',
              lineHeight: 1.65,
            }}
          >
            {t('checkinSub')}
          </p>
        </div>

        <div
          className="parry-surface-low"
          style={{
            padding: 16,
            borderRadius: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink)' }}>
            {t('difficultyTimeout')}
          </div>
          <div style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.55 }}>
            {t('difficultyTimeoutDesc')}
          </div>
        </div>
      </div>

      <div
        className="parry-media-frame col-span-7"
        style={{
          minHeight: 440,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 'clamp(22px, 3vw, 32px)',
          color: '#f5f7fa',
          backgroundColor: '#0e1015',
        }}
      >
        <img
          src="/media/parry_waiting_room_glass.webp"
          alt={t('checkinEyebrow')}
          className="parry-media-zoom"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.62,
            pointerEvents: 'none',
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at 50% 45%, rgba(9, 10, 13, 0.42) 0%, rgba(9, 10, 13, 0.84) 85%)',
            pointerEvents: 'none',
          }}
        />

        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span
            className="parry-badge"
            style={{
              backgroundColor: 'rgba(16, 18, 23, 0.82)',
              borderColor: 'rgba(255, 255, 255, 0.16)',
              color: '#f5f7fa',
            }}
          >
            {t('breatheCountdownLabel')}
          </span>
          <span
            className="parry-badge"
            style={{
              backgroundColor: completed
                ? 'rgba(16, 185, 129, 0.22)'
                : 'rgba(59, 130, 246, 0.22)',
              borderColor: completed
                ? 'rgba(52, 211, 153, 0.36)'
                : 'rgba(96, 165, 250, 0.36)',
              color: completed ? '#6ee7b7' : '#93c5fd',
            }}
          >
            {completed ? t('checkinCompleteTitle') : t('difficultyTimeout')}
          </span>
        </div>

        {!completed ? (
          <div
            style={{
              position: 'relative',
              zIndex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              gap: 24,
              margin: '24px 0',
            }}
          >
            {/* Single calm breathing halo */}
            <div
              className="parry-breathe-active"
              style={{
                width: 152,
                height: 152,
                borderRadius: 9999,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                background:
                  'radial-gradient(circle, rgba(59, 130, 246, 0.18) 0%, rgba(16, 18, 23, 0.72) 72%)',
                border: holding
                  ? '1.5px solid rgba(96, 165, 250, 0.72)'
                  : '1.5px solid rgba(255, 255, 255, 0.24)',
                boxShadow: holding
                  ? '0 0 36px rgba(59, 130, 246, 0.28)'
                  : '0 0 24px rgba(59, 130, 246, 0.12)',
                transition: 'border-color 220ms ease, box-shadow 220ms ease',
              }}
            >
              <span style={{ color: '#93c5fd', display: 'flex' }}>
                <IconShield size={28} />
              </span>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#f5f7fa',
                  letterSpacing: '0.01em',
                }}
              >
                {t('breatheCountdownLabel')}
              </span>
            </div>

            <button
              ref={pillRef}
              type="button"
              className="parry-btn parry-btn-lg parry-hold-pill"
              data-holding={holding}
              data-track-id="calm-checkin-hold-pill"
              onPointerDown={beginHold}
              onPointerUp={stopHold}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
              onKeyDown={handleKeyDown}
              onKeyUp={handleKeyUp}
              style={{
                minWidth: 240,
                height: 48,
                padding: '0 24px',
                backgroundColor: 'rgba(16, 18, 23, 0.88)',
                borderColor: holding ? 'var(--accent)' : 'rgba(255, 255, 255, 0.24)',
                color: '#f5f7fa',
                fontWeight: 600,
              }}
            >
              <span className="parry-hold-fill" aria-hidden="true" />
              <span>{holding ? t('checkinHoldActive') : t('checkinHoldIdle')}</span>
            </button>
          </div>
        ) : (
          <div
            className="parry-enter"
            style={{
              position: 'relative',
              zIndex: 1,
              margin: '24px auto',
              maxWidth: 380,
              width: '100%',
              padding: 24,
              borderRadius: 20,
              backgroundColor: 'rgba(16, 18, 23, 0.9)',
              border: '1px solid rgba(52, 211, 153, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 14,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 9999,
                backgroundColor: 'rgba(16, 185, 129, 0.2)',
                color: '#6ee7b7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <IconCheck size={24} />
            </div>
            <div className="display-tight" style={{ fontSize: 20, fontWeight: 700, color: '#f5f7fa' }}>
              {t('checkinCompleteTitle')}
            </div>
            <p style={{ margin: 0, fontSize: 13.5, color: 'rgba(245, 247, 250, 0.78)', lineHeight: 1.55 }}>
              {t('checkinCompleteSub')}
            </p>
            <button
              type="button"
              className="parry-btn parry-btn-tonal"
              data-track-id="calm-checkin-reset"
              onClick={handleReset}
              style={{ marginTop: 4 }}
            >
              <IconRefresh size={15} />
              <span>{t('checkinReset')}</span>
            </button>
          </div>
        )}

        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'flex',
            justifyContent: 'center',
            fontSize: 12.5,
            color: 'rgba(245, 247, 250, 0.72)',
            textAlign: 'center',
          }}
        >
          <span>{t('interventionSubtitle')}</span>
        </div>
      </div>
    </div>
  );
}
