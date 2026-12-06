import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  IconActivity,
  IconArrowRight,
  IconCheck,
  IconCpu,
  IconDownload,
  IconLock,
  IconPause,
  IconPlay,
  IconRefresh,
  IconShield,
  type SessionDifficulty,
  type TranslationKey,
} from '@parry/shared';
import { Reveal, onSpecularMove } from '../components/Reveal';

interface HomePageProps {
  t: (key: TranslationKey) => string;
  downloadsEnabled?: boolean;
  onNavigate: (path: string) => void;
  onDownloadTrack: (artifact: string) => void;
}

const ARTIFACTS = [
  {
    name: 'Windows Installer (.msi)',
    file: 'PARRY_0.2.0_x64_en-US.msi',
    desc: 'Recommended installer for Windows 10 and Windows 11 (64-bit).',
    badge: 'v0.2.0 · Recommended',
  },
  {
    name: 'Windows Setup (.exe)',
    file: 'PARRY_0.2.0_x64-setup.exe',
    desc: 'Standard executable setup wizard for quick installation.',
    badge: 'v0.2.0 · x64',
  },
  {
    name: 'Chrome & Edge Extension (.zip)',
    file: 'PARRY-Chrome-Edge-Extension-v0.2.0.zip',
    desc: 'Companion browser package for Chromium-based browsers.',
    badge: 'Browser',
  },
  {
    name: 'Windows 11 Build & Signing Kit (.zip)',
    file: 'PARRY-Windows11-Build-And-Signing-Kit-v0.2.0.zip',
    desc: 'Packaging, Authenticode signing, and Microsoft Store guide kit.',
    badge: 'Kit',
  },
  {
    name: 'Client Source Archive (.zip)',
    file: 'parry-client-source-v0.2.0.zip',
    desc: 'Full v0.2.0 source archive for independent inspection.',
    badge: 'Source',
  },
];

interface ModePreviewConfig {
  label: string;
  totalSec: number;
  initialRemainingSec: number;
  color: string;
  summary: string;
}

const MODE_PREVIEWS: Record<SessionDifficulty, ModePreviewConfig> = {
  standard: {
    label: 'Standard',
    totalSec: 45 * 60,
    initialRemainingSec: 21 * 60 + 36,
    color: '#94a3b8',
    summary: 'Flexible focus with instant pause or 5m/15m breaks whenever you need them.',
  },
  timeout: {
    label: 'Timeout',
    totalSec: 60 * 60,
    initialRemainingSec: 16 * 60 + 48,
    color: 'var(--accent)',
    summary: 'Calm 6-second breathing check-in and 2.5s tactile hold before taking a break.',
  },
  deep_focus: {
    label: 'Deep Focus',
    totalSec: 90 * 60,
    initialRemainingSec: 10 * 60 + 48,
    color: 'var(--status-active)',
    summary: 'Committed until completion. Closing the window tucks PARRY safely into the System Tray.',
  },
};

const BREATHE_SECONDS = 6;
const HOLD_DURATION_MS = 2500;

type CheckInPhase = 'idle' | 'breathing' | 'hold_ready' | 'break_granted' | 'returned';

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function HomePage({
  t,
  downloadsEnabled = true,
  onNavigate,
  onDownloadTrack,
}: HomePageProps) {
  // Hero interactive Focus Orb state
  const [previewMode, setPreviewMode] = useState<SessionDifficulty>('deep_focus');
  const [remainingSec, setRemainingSec] = useState<number>(
    MODE_PREVIEWS.deep_focus.initialRemainingSec,
  );
  const [timerRunning, setTimerRunning] = useState(true);
  const [heroTilting, setHeroTilting] = useState(false);

  // Interactive Calm Check-In Studio state
  const [checkInPhase, setCheckInPhase] = useState<CheckInPhase>('idle');
  const [breatheLeft, setBreatheLeft] = useState<number>(BREATHE_SECONDS);
  const [holding, setHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [releasedEarly, setReleasedEarly] = useState(false);
  const holdStartRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);

  const activePreview = MODE_PREVIEWS[previewMode];

  // Live ticking hero preview timer
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 1 ? prev - 1 : activePreview.totalSec));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, activePreview.totalSec]);

  const handleSelectMode = (mode: SessionDifficulty) => {
    setPreviewMode(mode);
    setRemainingSec(MODE_PREVIEWS[mode].initialRemainingSec);
  };

  // 3D pointer tilt + specular handler for Hero card
  const handleHeroTiltMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    onSpecularMove(ev);
    const rect = ev.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = (ev.clientX - rect.left) / rect.width - 0.5;
    const ny = (ev.clientY - rect.top) / rect.height - 0.5;
    const tiltX = (-ny * 7.5).toFixed(2);
    const tiltY = (nx * 8.5).toFixed(2);
    ev.currentTarget.style.setProperty('--tilt-x', `${tiltX}deg`);
    ev.currentTarget.style.setProperty('--tilt-y', `${tiltY}deg`);
    if (!heroTilting) setHeroTilting(true);
  };

  const handleHeroTiltLeave = (ev: React.PointerEvent<HTMLDivElement>) => {
    ev.currentTarget.style.setProperty('--tilt-x', '0deg');
    ev.currentTarget.style.setProperty('--tilt-y', '0deg');
    setHeroTilting(false);
  };

  // Subtle parallax micro-shift for Shield Architecture image frame
  const handleMediaParallax = (ev: React.PointerEvent<HTMLDivElement>) => {
    onSpecularMove(ev);
    const rect = ev.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = (ev.clientX - rect.left) / rect.width - 0.5;
    const ny = (ev.clientY - rect.top) / rect.height - 0.5;
    ev.currentTarget.style.setProperty('--px', `${(-nx * 10).toFixed(1)}px`);
    ev.currentTarget.style.setProperty('--py', `${(-ny * 8).toFixed(1)}px`);
  };

  const handleMediaParallaxLeave = (ev: React.PointerEvent<HTMLDivElement>) => {
    ev.currentTarget.style.setProperty('--px', '0px');
    ev.currentTarget.style.setProperty('--py', '0px');
  };

  // Calm Check-In 6-second breathing timer
  useEffect(() => {
    if (checkInPhase !== 'breathing') return;
    const id = window.setInterval(() => {
      setBreatheLeft((prev) => {
        if (prev <= 1) {
          setCheckInPhase('hold_ready');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [checkInPhase]);

  useEffect(() => {
    return () => {
      if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
    };
  }, []);

  const cancelHold = (markEarly: boolean) => {
    const wasHolding = holdStartRef.current !== null;
    setHolding(false);
    holdStartRef.current = null;
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    if (markEarly && wasHolding && checkInPhase === 'hold_ready') {
      setReleasedEarly(true);
    }
    setHoldProgress(0);
  };

  const startBreatheCheckIn = () => {
    cancelHold(false);
    setReleasedEarly(false);
    setBreatheLeft(BREATHE_SECONDS);
    setCheckInPhase('breathing');
  };

  const jumpToHoldDemo = () => {
    cancelHold(false);
    setReleasedEarly(false);
    setBreatheLeft(0);
    setCheckInPhase('hold_ready');
  };

  const startHold = () => {
    if (checkInPhase !== 'hold_ready' || holdStartRef.current !== null) return;
    setReleasedEarly(false);
    setHolding(true);
    holdStartRef.current = performance.now();

    const step = (now: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(pct);
      if (pct >= 1) {
        setHolding(false);
        holdStartRef.current = null;
        holdRafRef.current = null;
        setCheckInPhase('break_granted');
        return;
      }
      holdRafRef.current = requestAnimationFrame(step);
    };

    holdRafRef.current = requestAnimationFrame(step);
  };

  const handleReturnToFocus = () => {
    cancelHold(false);
    setReleasedEarly(false);
    setCheckInPhase('returned');
  };

  // Hero Focus Orb geometry
  const heroRadius = 96;
  const heroCirc = 2 * Math.PI * heroRadius;
  const heroProgress = Math.min(
    1,
    Math.max(0.06, (activePreview.totalSec - remainingSec) / activePreview.totalSec),
  );

  // Calm Check-In ring geometry
  const breatheRadius = 78;
  const breatheCirc = 2 * Math.PI * breatheRadius;
  const breatheProgress =
    checkInPhase === 'idle'
      ? 0.12
      : checkInPhase === 'breathing'
        ? (BREATHE_SECONDS - breatheLeft) / BREATHE_SECONDS
        : 1;
  const holdRadius = 62;
  const holdCirc = 2 * Math.PI * holdRadius;

  const activeStep =
    checkInPhase === 'breathing'
      ? 1
      : checkInPhase === 'hold_ready'
        ? 2
        : checkInPhase === 'break_granted' || checkInPhase === 'returned'
          ? 3
          : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 64 }} className="parry-enter">
      {/* 1. Asymmetric 7/5 Interactive Flagship Hero */}
      <section className="parry-grid-12" style={{ alignItems: 'center', paddingTop: 12 }}>
        <div className="col-span-7" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="parry-badge parry-badge-accent">
              <IconShield size={13} />
              Windows 11 · v0.2.0
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/changelog')}
              className="parry-badge"
              style={{ cursor: 'pointer' }}
            >
              What is new in v0.2.0
              <IconArrowRight size={12} />
            </button>
          </div>

          <h1
            className="display-tight"
            style={{
              margin: 0,
              fontSize: 'clamp(36px, 5.2vw, 58px)',
              lineHeight: 1.05,
              fontWeight: 700,
            }}
          >
            {t('heroHeadline')}
          </h1>

          <p
            style={{
              margin: 0,
              fontSize: 16.5,
              color: 'var(--ink-2)',
              maxWidth: 540,
              lineHeight: 1.65,
            }}
          >
            {t('heroSubhead')}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, paddingTop: 4 }}>
            <a
              href="/downloads/PARRY_0.2.0_x64_en-US.msi"
              download
              className="parry-btn parry-btn-primary parry-btn-lg parry-btn-magnetic"
              style={{ textDecoration: 'none' }}
              data-track-id="hero-download-msi"
              onClick={() => onDownloadTrack('PARRY_0.2.0_x64_en-US.msi')}
            >
              <IconDownload size={16} />
              {t('downloadWindowsMsi')}
            </a>
            <a
              href="/downloads/PARRY_0.2.0_x64-setup.exe"
              download
              className="parry-btn parry-btn-lg parry-btn-magnetic"
              style={{ textDecoration: 'none' }}
              data-track-id="hero-download-exe"
              onClick={() => onDownloadTrack('PARRY_0.2.0_x64-setup.exe')}
            >
              {t('downloadWindowsExe')}
            </a>
            <button
              type="button"
              className="parry-btn parry-btn-ghost parry-btn-lg"
              data-track-id="hero-view-pricing"
              onClick={() => onNavigate('/pricing')}
            >
              {t('navPricing')}
              <IconArrowRight size={15} />
            </button>
          </div>

          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px 20px',
              paddingTop: 6,
              color: 'var(--ink-2)',
              fontSize: 12.5,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconCpu size={14} />
              Local-only on Windows 11
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconLock size={14} />
              Monotonic session clock
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <IconCheck size={14} />
              SHA-256 verified installers
            </span>
          </div>
        </div>

        {/* Right 5 cols: 3D Pointer-Tilting Obsidian Titanium Showcase Card */}
        <div
          className="parry-surface parry-interactive parry-tilt-card col-span-5"
          data-tilting={heroTilting}
          onPointerMove={handleHeroTiltMove}
          onPointerLeave={handleHeroTiltLeave}
          style={{
            padding: 28,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 20,
            backgroundColor: '#0e1015',
            borderColor: 'rgba(255, 255, 255, 0.1)',
            color: '#f5f7fa',
            boxShadow: '0 24px 56px -28px rgba(0, 0, 0, 0.65)',
          }}
        >
          {/* Interactive Mode Switcher + Live Clock Pause/Resume */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              width: '100%',
            }}
          >
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {(['standard', 'timeout', 'deep_focus'] as SessionDifficulty[]).map((m) => {
                const active = previewMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    className={`parry-btn ${active ? 'parry-btn-tonal' : 'parry-btn-ghost'}`}
                    style={{
                      height: 32,
                      padding: '0 12px',
                      fontSize: 12,
                      color: active ? undefined : 'rgba(245, 247, 250, 0.72)',
                    }}
                    data-track-id={`hero-orb-mode-${m}`}
                    onClick={() => handleSelectMode(m)}
                  >
                    {MODE_PREVIEWS[m].label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label={timerRunning ? 'Pause preview timer' : 'Resume preview timer'}
              className="parry-btn parry-btn-ghost"
              style={{
                width: 32,
                height: 32,
                padding: 0,
                color: 'rgba(245, 247, 250, 0.78)',
                borderColor: 'rgba(255, 255, 255, 0.1)',
              }}
              data-track-id="hero-orb-toggle-tick"
              onClick={() => setTimerRunning((prev) => !prev)}
            >
              {timerRunning ? <IconPause size={13} /> : <IconPlay size={13} />}
            </button>
          </div>

          {/* Machined Obsidian Glass Focus Orb with Bespoke Hero Prism Visual */}
          <div
            style={{
              position: 'relative',
              width: 240,
              height: 240,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                width: 186,
                height: 186,
                borderRadius: 9999,
                overflow: 'hidden',
                backgroundColor: '#090a0d',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                boxShadow: 'inset 0 0 28px rgba(0, 0, 0, 0.76)',
              }}
            >
              <img
                src="/visuals/hero-prism.jpg"
                alt=""
                className="parry-orb-media"
                data-active={timerRunning}
                style={{
                  opacity: timerRunning ? 0.72 : 0.46,
                  maskImage:
                    'radial-gradient(circle, rgba(0,0,0,1) 48%, rgba(0,0,0,0.12) 84%, rgba(0,0,0,0) 100%)',
                  WebkitMaskImage:
                    'radial-gradient(circle, rgba(0,0,0,1) 48%, rgba(0,0,0,0.12) 84%, rgba(0,0,0,0) 100%)',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'radial-gradient(circle at 50% 48%, rgba(9, 10, 13, 0.54) 0%, rgba(9, 10, 13, 0.18) 60%, rgba(9, 10, 13, 0.68) 100%)',
                }}
              />
            </div>

            <svg
              width="240"
              height="240"
              viewBox="0 0 240 240"
              className={timerRunning ? 'parry-orb-active' : undefined}
              style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
            >
              <defs>
                <radialGradient id="webHeroOrb" cx="50%" cy="45%" r="55%">
                  <stop offset="0%" stopColor={activePreview.color} stopOpacity="0.26" />
                  <stop offset="100%" stopColor="#090a0d" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="webHeroRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--accent)" />
                  <stop offset="100%" stopColor={activePreview.color} />
                </linearGradient>
              </defs>
              <circle cx="120" cy="120" r="114" fill="url(#webHeroOrb)" />
              <polygon
                points="120,30 198,75 198,165 120,210 42,165 42,75"
                fill="none"
                stroke="rgba(255, 255, 255, 0.1)"
                strokeWidth="1"
              />
              <circle
                cx="120"
                cy="120"
                r={heroRadius}
                fill="none"
                stroke="rgba(255, 255, 255, 0.12)"
                strokeWidth="7"
              />
              <circle
                cx="120"
                cy="120"
                r={heroRadius}
                fill="none"
                stroke="url(#webHeroRing)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={heroCirc}
                strokeDashoffset={heroCirc * (1 - heroProgress)}
                transform="rotate(-90 120 120)"
                style={{ transition: 'stroke-dashoffset 420ms var(--spring-fluid)' }}
              />
            </svg>

            <div style={{ textAlign: 'center', position: 'relative', zIndex: 1 }}>
              <div
                className="tabular display-tight"
                style={{
                  fontSize: 40,
                  fontWeight: 700,
                  color: '#f5f7fa',
                  textShadow: '0 2px 14px rgba(9, 10, 13, 0.85)',
                }}
              >
                {formatClock(remainingSec)}
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'rgba(245, 247, 250, 0.78)',
                  marginTop: 2,
                  textShadow: '0 1px 8px rgba(9, 10, 13, 0.85)',
                }}
              >
                {activePreview.label} · {timerRunning ? 'Active' : 'Paused'}
              </div>
            </div>
          </div>

          <p
            style={{
              margin: 0,
              fontSize: 13,
              color: 'rgba(245, 247, 250, 0.72)',
              textAlign: 'center',
              lineHeight: 1.55,
              minHeight: 40,
            }}
          >
            {activePreview.summary}
          </p>

          {/* Live Floating Capsule Bar */}
          <div
            style={{
              width: '100%',
              height: 44,
              borderRadius: 9999,
              backgroundColor: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.14)',
              padding: '0 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 12.5,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 9999,
                  backgroundColor: activePreview.color,
                  opacity: timerRunning ? 1 : 0.45,
                }}
              />
              <span className="tabular" style={{ fontWeight: 600, color: '#f5f7fa' }}>
                {formatClock(remainingSec)}
              </span>
              <span style={{ color: 'rgba(245, 247, 250, 0.65)' }}>Floating Capsule</span>
            </span>
            <span className="tabular" style={{ fontSize: 11, color: 'rgba(245, 247, 250, 0.65)' }}>
              Ctrl+Shift+P
            </span>
          </div>
        </div>
      </section>

      {/* 2. Interactive "Try the Calm Check-In" Studio Section (Asymmetric 5/7) */}
      <Reveal>
        <section className="parry-grid-12" style={{ alignItems: 'stretch' }}>
          {/* Left 5 cols: Human-friendly Calm Check-In Story & Live Step Tracker */}
          <div
            className="parry-surface col-span-5"
            style={{
              padding: 30,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 22,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="parry-badge parry-badge-accent">
                  <IconActivity size={13} />
                  Try the Calm Check-In
                </span>
                <span className="parry-badge">Zero Typing</span>
              </div>

              <h2 className="display-tight" style={{ margin: 0, fontSize: 28, fontWeight: 700, lineHeight: 1.15 }}>
                A quiet pause instead of typed excuses.
              </h2>

              <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.65 }}>
                When a distraction opens during a Timeout session, PARRY steps in gently. Take one
                unhurried six-second breath, then either return to your work or hold steadily for
                2.5 seconds if you truly need a short break.
              </p>

              {/* Live 3-step guide synced with the interactive widget */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 4 }}>
                {[
                  {
                    step: 1,
                    title: '1. Six-second breath',
                    desc: 'A calm countdown gives your attention a moment to settle before pause controls appear.',
                  },
                  {
                    step: 2,
                    title: '2. 2.5-second tactile hold',
                    desc: 'No text boxes or guilt prompts—just a steady press-and-hold ring to confirm a 5m break.',
                  },
                  {
                    step: 3,
                    title: '3. Return calmly anytime',
                    desc: 'One click dismisses the check-in and brings you straight back to your active session.',
                  },
                ].map((item) => {
                  const isCurrent = activeStep === item.step;
                  return (
                    <div
                      key={item.step}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 12,
                        border: `1px solid ${isCurrent ? 'var(--accent)' : 'var(--hairline)'}`,
                        backgroundColor: isCurrent ? 'var(--accent-tonal)' : 'var(--s-low)',
                        transition:
                          'border-color 200ms var(--ease-effect), background-color 200ms var(--ease-effect)',
                      }}
                    >
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{item.title}</div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 3, lineHeight: 1.5 }}>
                        {item.desc}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="parry-btn parry-btn-tonal parry-btn-magnetic"
                data-track-id="checkin-studio-start-left"
                onClick={startBreatheCheckIn}
              >
                <IconRefresh size={14} />
                {checkInPhase === 'idle' ? 'Try 6s check-in' : 'Replay 6s breath'}
              </button>
            </div>
          </div>

          {/* Right 7 cols: Live Interactive 6s Breathe + 2.5s Press-and-Hold Studio */}
          <div
            className="parry-media-frame parry-interactive col-span-7"
            onPointerMove={onSpecularMove}
            style={{
              minHeight: 440,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: 30,
              color: '#f5f7fa',
            }}
          >
            {/* Bespoke Calm Breathe Studio Visual Backdrop */}
            <img
              src="/visuals/calm-breathe.jpg"
              alt="Concentric frosted glass rings representing PARRY's calm breathing check-in"
              className={`parry-breathe-media ${checkInPhase === 'breathing' ? 'parry-breathe-active' : ''}`}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                opacity: checkInPhase === 'breathing' ? 0.72 : 0.56,
                pointerEvents: 'none',
              }}
            />
            {/* Contrast Scrim for Crisp Typography Across Themes */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'radial-gradient(circle at 50% 48%, rgba(9, 10, 13, 0.52) 0%, rgba(9, 10, 13, 0.78) 82%)',
                pointerEvents: 'none',
              }}
            />

            {/* Top Studio Bar */}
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
                className="parry-badge tabular"
                style={{
                  backgroundColor: 'rgba(17, 19, 24, 0.82)',
                  borderColor: 'rgba(255, 255, 255, 0.14)',
                  color: '#f5f7fa',
                }}
              >
                Discord.exe · Timeout Demo
              </span>
              <span
                className="parry-badge"
                style={{
                  backgroundColor:
                    checkInPhase === 'returned' || checkInPhase === 'break_granted'
                      ? 'rgba(16, 185, 129, 0.2)'
                      : 'rgba(59, 130, 246, 0.2)',
                  borderColor: 'transparent',
                  color:
                    checkInPhase === 'returned' || checkInPhase === 'break_granted'
                      ? '#34d399'
                      : '#93c5fd',
                }}
              >
                {checkInPhase === 'idle' && 'Interactive Preview'}
                {checkInPhase === 'breathing' && 'Breathing Check-In'}
                {checkInPhase === 'hold_ready' && (holding ? 'Holding steadily...' : 'Hold Ready')}
                {checkInPhase === 'break_granted' && '5-Minute Break Granted'}
                {checkInPhase === 'returned' && 'Returned to Focus'}
              </span>
            </div>

            {/* Center Interactive Dual Ring (6s Breathe Outer + 2.5s Hold Inner) */}
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 18,
                margin: '16px 0',
              }}
            >
              <div style={{ position: 'relative', width: 196, height: 196 }}>
                <svg
                  width="196"
                  height="196"
                  viewBox="0 0 196 196"
                  style={{ transform: 'rotate(-90deg)' }}
                >
                  <defs>
                    <linearGradient id="homeCalmGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#60a5fa" />
                      <stop offset="100%" stopColor="#10b981" />
                    </linearGradient>
                  </defs>
                  {/* Outer 6s breathe track */}
                  <circle
                    cx="98"
                    cy="98"
                    r={breatheRadius}
                    fill="rgba(9, 10, 13, 0.54)"
                    stroke="rgba(255, 255, 255, 0.14)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="98"
                    cy="98"
                    r={breatheRadius}
                    fill="none"
                    stroke="url(#homeCalmGrad)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={breatheCirc}
                    strokeDashoffset={breatheCirc * (1 - breatheProgress)}
                    style={{ transition: 'stroke-dashoffset 450ms var(--spring-fluid)' }}
                  />
                  {/* Inner 2.5s tactile press-and-hold track */}
                  <circle
                    cx="98"
                    cy="98"
                    r={holdRadius}
                    fill="none"
                    stroke="rgba(255, 255, 255, 0.12)"
                    strokeWidth="4"
                  />
                  <circle
                    cx="98"
                    cy="98"
                    r={holdRadius}
                    fill="none"
                    stroke={checkInPhase === 'break_granted' ? '#10b981' : '#60a5fa'}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    className="parry-hold-ring"
                    data-holding={holding}
                    strokeDasharray={holdCirc}
                    strokeDashoffset={
                      checkInPhase === 'break_granted' ? 0 : holdCirc * (1 - holdProgress)
                    }
                    opacity={
                      holding || checkInPhase === 'break_granted'
                        ? 1
                        : checkInPhase === 'hold_ready'
                          ? 0.35
                          : 0.15
                    }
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
                    gap: 3,
                  }}
                >
                  {checkInPhase === 'idle' && (
                    <>
                      <span className="tabular display-tight" style={{ fontSize: 38, fontWeight: 700 }}>
                        6s
                      </span>
                      <span style={{ fontSize: 12, color: 'rgba(245, 247, 250, 0.74)' }}>
                        Calm breath
                      </span>
                    </>
                  )}
                  {checkInPhase === 'breathing' && (
                    <>
                      <span className="tabular display-tight" style={{ fontSize: 40, fontWeight: 700 }}>
                        {breatheLeft}s
                      </span>
                      <span style={{ fontSize: 12, color: 'rgba(245, 247, 250, 0.8)' }}>
                        {breatheLeft > 3 ? 'Breathe in slowly' : 'Exhale gently'}
                      </span>
                    </>
                  )}
                  {checkInPhase === 'hold_ready' && (
                    <>
                      {holding ? (
                        <>
                          <span className="tabular display-tight" style={{ fontSize: 32, fontWeight: 700 }}>
                            {(holdProgress * 2.5).toFixed(1)}s
                          </span>
                          <span style={{ fontSize: 11.5, color: '#93c5fd' }}>Keep holding</span>
                        </>
                      ) : (
                        <>
                          <IconShield size={28} />
                          <span style={{ fontSize: 12, color: 'rgba(245, 247, 250, 0.78)' }}>
                            Hold 2.5s
                          </span>
                        </>
                      )}
                    </>
                  )}
                  {checkInPhase === 'break_granted' && (
                    <>
                      <span style={{ color: '#34d399' }}>
                        <IconCheck size={30} />
                      </span>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: '#f5f7fa' }}>
                        5m break ready
                      </span>
                    </>
                  )}
                  {checkInPhase === 'returned' && (
                    <>
                      <span style={{ color: '#34d399' }}>
                        <IconShield size={28} />
                      </span>
                      <span style={{ fontSize: 12.5, fontWeight: 600, color: '#f5f7fa' }}>
                        Back in focus
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div style={{ maxWidth: 420 }}>
                <div className="display-tight" style={{ fontSize: 20, fontWeight: 600 }}>
                  {checkInPhase === 'idle' && 'Take a calm breath before switching tasks.'}
                  {checkInPhase === 'breathing' && 'Pause for a quiet breath.'}
                  {checkInPhase === 'hold_ready' && 'Return to focus, or press and hold for a break.'}
                  {checkInPhase === 'break_granted' && 'Enjoy a brief 5-minute break.'}
                  {checkInPhase === 'returned' && 'Welcome back to your session.'}
                </div>
                <p
                  style={{
                    margin: '6px 0 0',
                    fontSize: 13,
                    color: releasedEarly ? '#fbbf24' : 'rgba(245, 247, 250, 0.74)',
                    lineHeight: 1.5,
                  }}
                >
                  {releasedEarly
                    ? 'Released early — press and hold steadily for 2.5 seconds to confirm a break.'
                    : checkInPhase === 'idle'
                      ? 'Start the 6-second breathing timer or jump directly to the 2.5-second tactile hold.'
                      : checkInPhase === 'breathing'
                        ? 'You can return to focus immediately, or wait for the breath ring to complete.'
                        : checkInPhase === 'hold_ready'
                          ? 'Press and hold the button below (or hold Space/Enter while focused) for 2.5 seconds.'
                          : checkInPhase === 'break_granted'
                            ? 'In the desktop app, PARRY quietly resumes your shield once the break ends.'
                            : 'Discord.exe stays tucked away until your session finishes.'}
                </p>
              </div>
            </div>

            {/* Interactive Action Bar */}
            <div
              style={{
                position: 'relative',
                zIndex: 1,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: 10,
              }}
            >
              {checkInPhase === 'idle' && (
                <>
                  <button
                    type="button"
                    className="parry-btn parry-btn-primary parry-btn-lg parry-btn-magnetic"
                    data-track-id="checkin-demo-start"
                    onClick={startBreatheCheckIn}
                  >
                    <IconPlay size={15} />
                    Start 6s check-in
                  </button>
                  <button
                    type="button"
                    className="parry-btn parry-btn-lg"
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.08)',
                      borderColor: 'rgba(255, 255, 255, 0.16)',
                      color: '#f5f7fa',
                    }}
                    data-track-id="checkin-demo-skip-hold"
                    onClick={jumpToHoldDemo}
                  >
                    Try 2.5s hold directly
                  </button>
                </>
              )}

              {(checkInPhase === 'breathing' || checkInPhase === 'hold_ready') && (
                <>
                  <button
                    type="button"
                    className="parry-btn parry-btn-primary parry-btn-lg parry-btn-magnetic"
                    data-track-id="checkin-demo-return"
                    onClick={handleReturnToFocus}
                  >
                    <IconShield size={15} />
                    Return to focus
                  </button>
                  <button
                    type="button"
                    className="parry-btn parry-btn-lg parry-hold-btn"
                    disabled={checkInPhase === 'breathing'}
                    data-holding={holding}
                    data-track-id="checkin-demo-hold"
                    style={{
                      minWidth: 218,
                      backgroundColor: holding
                        ? 'rgba(59, 130, 246, 0.28)'
                        : 'rgba(255, 255, 255, 0.09)',
                      borderColor: holding
                        ? 'var(--accent)'
                        : 'rgba(255, 255, 255, 0.18)',
                      color: '#f5f7fa',
                    }}
                    onPointerDown={startHold}
                    onPointerUp={() => cancelHold(true)}
                    onPointerLeave={() => cancelHold(true)}
                    onPointerCancel={() => cancelHold(true)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        startHold();
                      }
                    }}
                    onKeyUp={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        cancelHold(true);
                      }
                    }}
                  >
                    {checkInPhase === 'breathing'
                      ? `Wait ${breatheLeft}s to pause`
                      : holding
                        ? `Holding (${(holdProgress * 2.5).toFixed(1)}s / 2.5s)`
                        : 'Press and hold 2.5s for break'}
                  </button>
                </>
              )}

              {(checkInPhase === 'break_granted' || checkInPhase === 'returned') && (
                <button
                  type="button"
                  className="parry-btn parry-btn-primary parry-btn-lg parry-btn-magnetic"
                  data-track-id="checkin-demo-replay"
                  onClick={startBreatheCheckIn}
                >
                  <IconRefresh size={15} />
                  Run check-in again
                </button>
              )}
            </div>
          </div>
        </section>
      </Reveal>

      {/* 3. Windows 11 Shield Architecture Showcase (Asymmetric 7/5) */}
      <Reveal delayMs={60}>
        <section className="parry-grid-12" style={{ alignItems: 'stretch' }}>
          {/* Left 7 cols: Widescreen Bespoke Shield Architecture Visual Frame */}
          <div
            className="parry-media-frame parry-interactive col-span-7"
            onPointerMove={handleMediaParallax}
            onPointerLeave={handleMediaParallaxLeave}
            style={{
              minHeight: 380,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <img
              src="/visuals/shield-architecture.jpg"
              alt="Interlocking dark brushed titanium armor plates illuminated by a cobalt-blue shield line"
              className="parry-media-zoom"
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'cover',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(9, 10, 13, 0.42) 0%, rgba(9, 10, 13, 0.14) 45%, rgba(9, 10, 13, 0.88) 100%)',
                pointerEvents: 'none',
              }}
            />

            <div style={{ position: 'relative', zIndex: 1, padding: 24 }}>
              <span
                className="parry-badge"
                style={{
                  backgroundColor: 'rgba(17, 19, 24, 0.8)',
                  borderColor: 'rgba(255, 255, 255, 0.16)',
                  color: '#f5f7fa',
                }}
              >
                <IconShield size={13} />
                User-Mode Win32 Shield
              </span>
            </div>

            <div style={{ position: 'relative', zIndex: 1, padding: 26, color: '#f5f7fa' }}>
              <div className="display-tight" style={{ fontSize: 22, fontWeight: 700 }}>
                Native Windows 11 protection, zero system hacks.
              </div>
              <p
                style={{
                  margin: '6px 0 0',
                  fontSize: 13.5,
                  color: 'rgba(245, 247, 250, 0.78)',
                  maxWidth: 520,
                  lineHeight: 1.55,
                }}
              >
                Every active window check stays strictly on your PC in standard user space—keeping
                your work calm, private, and safe across restarts or sleep.
              </p>
            </div>
          </div>

          {/* Right 5 cols: Clear, Jargon-Free Architecture Bullets */}
          <div
            className="parry-surface col-span-5"
            style={{
              padding: 30,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 20,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--accent)' }}>
                <IconCpu size={19} />
                <span style={{ fontWeight: 600, fontSize: 13 }}>Windows 11 Shield Architecture</span>
              </div>

              <h2 className="display-tight" style={{ margin: 0, fontSize: 26, fontWeight: 700, lineHeight: 1.15 }}>
                Built to stay steady, polite, and reversible.
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <span
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      backgroundColor: 'var(--accent-tonal)',
                      color: 'var(--accent)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    <IconLock size={15} />
                  </span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>Monotonic clock protection</div>
                    <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.55 }}>
                      Committed timers follow Windows' steady uptime clock, so changing your system
                      time or waking from sleep never breaks a focus block.
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <span
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      backgroundColor: 'var(--status-active-tonal)',
                      color: 'var(--status-active)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    <IconShield size={15} />
                  </span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>Non-destructive window shielding</div>
                    <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.55 }}>
                      Distracting apps are gently minimized and guided to a calm check-in rather
                      than force-closed, so you never lose unsaved tabs or drafts.
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <span
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 10,
                      backgroundColor: 'var(--s-high)',
                      color: 'var(--ink)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    <IconCheck size={15} />
                  </span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>Zero hosts-file risk</div>
                    <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 2, lineHeight: 1.55 }}>
                      No kernel drivers, no DNS tampering, and zero edits to your Windows{' '}
                      <code className="tabular" style={{ fontSize: 12 }}>hosts</code> file—so your
                      networking stays untouched even if you uninstall.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
              {[
                'Frameless Windows 11 window',
                'System Tray Deep Focus',
                'Real local focus hours',
              ].map((tag) => (
                <span key={tag} className="parry-badge">
                  <IconCheck size={12} />
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </section>
      </Reveal>

      {/* 4. Downloads Section (All 5 Verified Artifacts) */}
      <Reveal delayMs={90}>
        <section
          className="parry-surface-low"
          style={{ padding: 30, display: 'flex', flexDirection: 'column', gap: 18 }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div>
              <h2 className="display-tight" style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>
                {t('downloadsTitle')}
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-2)' }}>
                Direct installers and companion packages, all verified with SHA-256 checksums.
              </p>
            </div>
            <a
              href="/downloads/SHA256SUMS.txt"
              target="_blank"
              rel="noreferrer"
              className="parry-badge tabular"
              style={{ textDecoration: 'none' }}
            >
              SHA256SUMS.txt
            </a>
          </div>

          {!downloadsEnabled ? (
            <div className="parry-surface" style={{ padding: 18, borderRadius: 14, fontSize: 13.5, color: 'var(--ink-2)' }}>
              Public installer downloads are temporarily paused during release preparation. Please check back shortly.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {ARTIFACTS.map((item) => (
                <div
                  key={item.file}
                  className="parry-interactive"
                  onPointerMove={onSpecularMove}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '16px 18px',
                    borderRadius: 14,
                    backgroundColor: 'var(--s)',
                    border: '1px solid var(--hairline)',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 600, fontSize: 14.5 }}>{item.name}</span>
                      <span className="parry-badge" style={{ height: 20, fontSize: 11 }}>
                        {item.badge}
                      </span>
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 3 }}>
                      {item.desc}
                    </div>
                  </div>
                  <a
                    href={`/downloads/${item.file}`}
                    download
                    className="parry-btn parry-btn-magnetic"
                    style={{ textDecoration: 'none' }}
                    data-track-id={`download-${item.file}`}
                    onClick={() => onDownloadTrack(item.file)}
                  >
                    <IconDownload size={14} />
                    <span className="tabular" style={{ fontSize: 12 }}>
                      {item.file}
                    </span>
                  </a>
                </div>
              ))}
            </div>
          )}

          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>
            {t('smartScreenNote')}
          </p>
        </section>
      </Reveal>
    </div>
  );
}
