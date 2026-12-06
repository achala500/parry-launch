import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  GripHorizontal,
  Lock,
  Pause,
  Play,
  Shield,
  ShieldCheck,
  Sliders,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  OpticalPrismCanvas,
  SPRING_DEFAULT,
  SPRING_FAST,
  TAP_PRESS,
  type SessionDifficulty,
  type TranslateFn,
} from '@parry/shared';

interface InteractiveCinemaProps {
  t: TranslateFn;
}

type CinemaTab = 'sanctuary' | 'picker' | 'insights' | 'intervention';

const DEMO_APPS = [
  { id: 'discord', name: 'Discord', exe: 'Discord.exe', cat: 'Social & Chat', running: true },
  { id: 'chrome', name: 'Google Chrome', exe: 'chrome.exe', cat: 'Browsers', running: true },
  { id: 'steam', name: 'Steam', exe: 'Steam.exe', cat: 'Gaming', running: false },
  { id: 'spotify', name: 'Spotify', exe: 'Spotify.exe', cat: 'Media', running: true },
  { id: 'code', name: 'Visual Studio Code', exe: 'Code.exe', cat: 'Productivity', running: true },
];

const DEMO_HOURLY = [
  { hour: '09:00', focused: 42, productive: 14, distracting: 4 },
  { hour: '11:00', focused: 52, productive: 6, distracting: 2 },
  { hour: '13:00', focused: 24, productive: 20, distracting: 11 },
  { hour: '15:00', focused: 48, productive: 9, distracting: 3 },
  { hour: '17:00', focused: 36, productive: 16, distracting: 5 },
  { hour: '19:00', focused: 44, productive: 8, distracting: 2 },
];

export function InteractiveCinema({ t }: InteractiveCinemaProps) {
  const [activeTab, setActiveTab] = useState<CinemaTab>('sanctuary');
  const [difficulty, setDifficulty] = useState<SessionDifficulty>('timeout');
  const [running, setRunning] = useState(true);
  const [secondsLeft, setSecondsLeft] = useState(45 * 60);
  const [blockedIds, setBlockedIds] = useState<string[]>(['discord', 'steam']);

  // Calm intervention live demo state
  const [holding, setHolding] = useState(false);
  const [holdDone, setHoldDone] = useState(false);
  const holdStartRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const holdPillRef = useRef<HTMLButtonElement | null>(null);
  const capsuleBoundsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 45 * 60));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    return () => {
      if (holdRafRef.current !== null) cancelAnimationFrame(holdRafRef.current);
    };
  }, []);

  const formatMmSs = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const toggleApp = (id: string) => {
    setBlockedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const startHold = () => {
    if (holdDone || holdStartRef.current !== null) return;
    setHolding(true);
    holdStartRef.current = performance.now();
    const tick = (now: number) => {
      if (holdStartRef.current === null) return;
      const pct = Math.min(1, (now - holdStartRef.current) / 2500);
      holdPillRef.current?.style.setProperty('--hold-progress', pct.toFixed(4));
      if (pct >= 1) {
        holdStartRef.current = null;
        holdRafRef.current = null;
        setHolding(false);
        setHoldDone(true);
        holdPillRef.current?.style.setProperty('--hold-progress', '0');
        return;
      }
      holdRafRef.current = requestAnimationFrame(tick);
    };
    holdRafRef.current = requestAnimationFrame(tick);
  };

  const cancelHold = () => {
    setHolding(false);
    holdStartRef.current = null;
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    holdPillRef.current?.style.setProperty('--hold-progress', '0');
  };

  const tabs: Array<{ id: CinemaTab; label: string; icon: React.ReactNode }> = [
    { id: 'sanctuary', label: t('navFocus'), icon: <ShieldCheck size={14} /> },
    { id: 'picker', label: t('navPolicies'), icon: <Sliders size={14} /> },
    { id: 'insights', label: t('navTelemetry'), icon: <Activity size={14} /> },
    { id: 'intervention', label: t('heroSecondaryCta'), icon: <Shield size={14} /> },
  ];

  const progress = 1 - secondsLeft / (45 * 60);

  return (
    <section
      id="cinema"
      ref={capsuleBoundsRef}
      style={{
        width: '100%',
        padding: 'clamp(44px, 6vw, 84px) clamp(16px, 4vw, 32px)',
        borderTop: '1px solid var(--hairline)',
        borderBottom: '1px solid var(--hairline)',
        backgroundColor: 'var(--s-low)',
      }}
    >
      <div style={{ maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 18,
          }}
        >
          <div>
            <span className="parry-badge parry-badge-accent">{t('checkinEyebrow')}</span>
            <h2
              className="display-tight"
              style={{ margin: '10px 0 0', fontSize: 'clamp(28px, 3.6vw, 40px)', fontWeight: 700, lineHeight: 1.08 }}
            >
              {t('walkthroughStep4Title')}
            </h2>
            <p style={{ margin: '8px 0 0', fontSize: 15, color: 'var(--ink-2)', maxWidth: 580 }}>
              {t('walkthroughStep4Desc')}
            </p>
          </div>

          <div className="parry-tabs" role="tablist" aria-label="Workspace preview tabs">
            {tabs.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-active={active}
                  className="parry-tab-btn"
                  onClick={() => setActiveTab(item.id)}
                >
                  {active && (
                    <motion.span
                      layoutId="cinema-tab-pill"
                      transition={SPRING_FAST}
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
          </div>
        </div>

        {/* Interactive Desktop Frame Simulation */}
        <div
          className="parry-surface parry-grain"
          style={{
            padding: 'clamp(20px, 3vw, 32px)',
            borderRadius: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
          }}
        >
          <AnimatePresence mode="wait">
            {activeTab === 'sanctuary' && (
              <motion.div
                key="cinema-sanctuary"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_DEFAULT}
                className="parry-grid-12"
                style={{ alignItems: 'center', gap: 28 }}
              >
                <div
                  className="col-span-7"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '12px 0',
                    gap: 18,
                  }}
                >
                  <div style={{ position: 'relative', width: 248, height: 248, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {running && (
                      <motion.div
                        aria-hidden="true"
                        animate={{ scale: [0.95, 1.07, 0.95], opacity: [0.3, 0.08, 0.3] }}
                        transition={{ repeat: Infinity, duration: 3.6, ease: 'easeInOut' }}
                        style={{
                          position: 'absolute',
                          inset: -6,
                          borderRadius: 9999,
                          border: '1px solid var(--accent-border)',
                          pointerEvents: 'none',
                        }}
                      />
                    )}
                    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <OpticalPrismCanvas
                        size={232}
                        active={running}
                        paused={!running}
                        difficulty={difficulty}
                        progress={progress}
                        interactive
                      />
                    </div>
                    <div style={{ position: 'relative', zIndex: 2, textAlign: 'center', pointerEvents: 'none' }}>
                      <div className="tabular display-tight" style={{ fontSize: 44, fontWeight: 700, lineHeight: 1 }}>
                        {formatMmSs(secondsLeft)}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 6 }}>
                        {running ? t('activeFocusLabel') : t('pauseSession')}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <motion.button
                      whileHover={{ y: -1, scale: 1.02 }}
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      type="button"
                      className="parry-btn parry-btn-primary"
                      onClick={() => setRunning((r) => !r)}
                      data-cursor={running ? 'Pause' : 'Resume'}
                    >
                      {running ? <Pause size={15} /> : <Play size={15} />}
                      <span>{running ? t('pauseSession') : t('resumeSession')}</span>
                    </motion.button>
                    <span className="parry-badge tabular" style={{ height: 40, padding: '0 14px' }}>
                      {blockedIds.length} · {t('targetProcesses')}
                    </span>
                  </div>
                </div>

                <div className="col-span-5" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>
                    {t('difficultyLabel')}
                  </div>
                  {(
                    [
                      { id: 'standard', label: t('difficultyStandard'), desc: t('difficultyStandardDesc') },
                      { id: 'timeout', label: t('difficultyTimeout'), desc: t('difficultyTimeoutDesc') },
                      { id: 'deep_focus', label: t('difficultyDeepFocus'), desc: t('difficultyDeepFocusDesc') },
                    ] as const
                  ).map((tier) => {
                    const selected = difficulty === tier.id;
                    return (
                      <motion.button
                        key={tier.id}
                        whileHover={{ y: -2, scale: 1.01 }}
                        whileTap={TAP_PRESS}
                        transition={SPRING_FAST}
                        type="button"
                        onClick={() => setDifficulty(tier.id)}
                        className="parry-surface-low"
                        style={{
                          padding: 14,
                          borderRadius: 16,
                          textAlign: 'left',
                          cursor: 'pointer',
                          borderColor: selected ? 'var(--accent)' : 'var(--hairline)',
                          backgroundColor: selected ? 'var(--accent-tonal)' : 'var(--s-low)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 4,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>
                          <span>{tier.label}</span>
                          {tier.id === 'deep_focus' && <Lock size={13} style={{ color: 'var(--ink-2)' }} />}
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45 }}>
                          {tier.desc}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {activeTab === 'picker' && (
              <motion.div
                key="cinema-picker"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_DEFAULT}
                style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>
                    {t('policiesTitle')} · Windows 11 App Discovery
                  </div>
                  <span className="parry-badge parry-badge-active">
                    System Settings & Calculator protected
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                  {DEMO_APPS.map((app) => {
                    const checked = blockedIds.includes(app.id);
                    return (
                      <motion.div
                        key={app.id}
                        whileHover={{ y: -2 }}
                        transition={SPRING_FAST}
                        className="parry-surface-low"
                        style={{
                          padding: '12px 14px',
                          borderRadius: 14,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          borderColor: checked ? 'var(--accent-border)' : 'var(--hairline)',
                        }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontWeight: 600, fontSize: 13.5 }}>{app.name}</span>
                            {app.running && (
                              <motion.span
                                animate={{ scale: [1, 1.38, 1], opacity: [0.8, 1, 0.8] }}
                                transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
                                style={{
                                  width: 6,
                                  height: 6,
                                  borderRadius: 9999,
                                  backgroundColor: 'var(--status-active)',
                                }}
                                title="Open now"
                              />
                            )}
                          </div>
                          <div style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                            {app.cat} · <span className="tabular">{app.exe}</span>
                          </div>
                        </div>
                        <motion.button
                          whileTap={{ scale: 0.94 }}
                          type="button"
                          role="switch"
                          aria-checked={checked}
                          aria-label={`Shield ${app.name}`}
                          data-checked={checked}
                          className="parry-switch"
                          onClick={() => toggleApp(app.id)}
                        >
                          <span className="parry-switch-thumb" />
                        </motion.button>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {activeTab === 'insights' && (
              <motion.div
                key="cinema-insights"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_DEFAULT}
                className="parry-grid-12"
                style={{ alignItems: 'center', gap: 24 }}
              >
                <div className="col-span-4" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="parry-surface-low" style={{ padding: 18, borderRadius: 16 }}>
                    <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{t('focusIndex')}</div>
                    <div className="tabular display-tight" style={{ fontSize: 40, fontWeight: 700, marginTop: 4 }}>
                      86
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--status-active)', marginTop: 4 }}>
                      4h 52m focused · Windows idle-aware
                    </div>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.55 }}>
                    Idle time resets automatically after 2 minutes of inactivity so Screen Time stays honest.
                  </div>
                </div>
                <div className="col-span-8" style={{ height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={DEMO_HOURLY} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                      <CartesianGrid stroke="var(--hairline)" vertical={false} />
                      <XAxis dataKey="hour" tick={{ fill: 'var(--ink-2)', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: 'var(--ink-2)', fontSize: 11 }} axisLine={false} tickLine={false} unit="m" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--s)',
                          border: '1px solid var(--hairline-strong)',
                          borderRadius: 12,
                          color: 'var(--ink)',
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="focused" name="Focused" stackId="a" fill="var(--cat-focused)" />
                      <Bar dataKey="productive" name="Productive" stackId="a" fill="var(--cat-productive)" />
                      <Bar dataKey="distracting" name="Distracting" stackId="a" fill="var(--cat-distracting)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </motion.div>
            )}

            {activeTab === 'intervention' && (
              <motion.div
                key="cinema-intervention"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_DEFAULT}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 16, padding: '8px 0' }}
              >
                <span className="parry-badge parry-badge-warn">Discord · paused via SW_MINIMIZE</span>
                <h3 className="display-tight" style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>
                  {holdDone ? t('checkinCompleteTitle') : t('interventionTitle')}
                </h3>
                <p style={{ margin: 0, maxWidth: 500, fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.55 }}>
                  {holdDone ? t('checkinCompleteSub') : t('checkinSub')}
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <motion.button
                    whileTap={{ scale: 0.985 }}
                    ref={holdPillRef}
                    type="button"
                    className="parry-btn parry-btn-tonal parry-hold-pill"
                    data-holding={holding}
                    onPointerDown={startHold}
                    onPointerUp={cancelHold}
                    onPointerLeave={cancelHold}
                    onPointerCancel={cancelHold}
                    onClick={holdDone ? () => setHoldDone(false) : undefined}
                    style={{ minWidth: 236, height: 42 }}
                  >
                    <span className="parry-hold-fill" aria-hidden="true" />
                    <span>
                      {holdDone
                        ? t('checkinReset')
                        : holding
                          ? t('checkinHoldActive')
                          : t('checkinHoldIdle')}
                    </span>
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Draggable 320x52px Floating Capsule Preview Bar */}
          <div
            style={{
              borderTop: '1px solid var(--hairline)',
              paddingTop: 18,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 14,
            }}
          >
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
              {t('story2Title')} · <span className="tabular">320×52 · Ctrl+Shift+P</span>
            </div>

            <motion.div
              drag
              dragConstraints={capsuleBoundsRef}
              dragElastic={0.12}
              whileDrag={{ scale: 1.03 }}
              data-cursor="Drag"
              style={{
                width: 320,
                maxWidth: '100%',
                height: 52,
                padding: '0 14px',
                borderRadius: 9999,
                backgroundColor: 'var(--s-low)',
                border: '1px solid var(--hairline-strong)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                cursor: 'grab',
                userSelect: 'none',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <GripHorizontal size={14} style={{ color: 'var(--ink-2)' }} />
                <span style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: running ? 'var(--status-active)' : 'var(--status-warn)' }} />
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>{t('activeFocusLabel')}</span>
              </div>
              <span className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>
                {formatMmSs(secondsLeft)}
              </span>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
