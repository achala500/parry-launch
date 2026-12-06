import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Activity, Award, Clock, Flame, Shield, ShieldCheck, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  SPRING_DEFAULT,
  SPRING_FAST,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  TAP_PRESS,
  formatLocaleNumber,
  useAnimatedNumber,
  type EnforcementPolicy,
  type FocusSession,
  type Locale,
  type ScreenTimeSummary,
  type TranslateFn,
} from '@parry/shared';
import { getScreenTimeSummary } from '../bridge';
import { createDesktopExtraTranslator } from '../desktopI18n';
import { computeDesktopUserStats } from '../stats';
import { createV3Translator } from '../v3Labels';
import { AppIconTile } from './AppIconTile';

interface InsightsViewProps {
  locale: Locale;
  activePolicy: EnforcementPolicy | null;
  sessions: FocusSession[];
  t: TranslateFn;
  onToggleShieldApp: (exeName: string, humanName: string) => void;
}

function formatDurationHuman(seconds: number, hUnit: string, mUnit: string): string {
  const mins = Math.max(0, Math.round(seconds / 60));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}${hUnit} ${m}${mUnit}`;
  if (h > 0) return `${h}${hUnit}`;
  return `${m}${mUnit}`;
}

export function InsightsView({
  locale,
  activePolicy,
  sessions,
  t,
  onToggleShieldApp,
}: InsightsViewProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const v3 = useMemo(() => createV3Translator(locale), [locale]);

  const [range, setRange] = useState<'today' | '7d' | '30d'>('today');
  const [chartMode, setChartMode] = useState<'stacked' | 'velocity'>('stacked');
  const [summary, setSummary] = useState<ScreenTimeSummary | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const next = await getScreenTimeSummary(range);
      if (active) setSummary(next);
    };
    void load();
    const id = window.setInterval(() => void load(), 10_000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [range]);

  const sessionStats = useMemo(
    () =>
      computeDesktopUserStats({
        sessions,
        policies: activePolicy ? [activePolicy] : [],
        schedules: [],
        plan: 'free',
      }),
    [sessions, activePolicy],
  );

  const avgBlockMin = useMemo(() => {
    const completed = sessions.filter((s) => Boolean(s.completed));
    const list = completed.length > 0 ? completed : sessions;
    if (list.length === 0) return 0;
    const total = list.reduce((sum, s) => sum + Math.max(0, Number(s.actualMinutes) || 0), 0);
    return Math.round(total / list.length);
  }, [sessions]);

  const chartData = useMemo(() => {
    if (!summary) return [];
    return summary.buckets.map((b) => {
      const focusedMin = Math.round(b.focusedSec / 60);
      const productiveMin = Math.round(b.productiveSec / 60);
      return {
        label: b.label,
        focusedMin,
        productiveMin,
        neutralMin: Math.round(b.neutralSec / 60),
        distractingMin: Math.round(b.distractingSec / 60),
        depthMin: focusedMin + productiveMin,
        totalSec: b.totalSec,
      };
    });
  }, [summary]);

  // 24-hour concentration heatmap combining screen time buckets with real completed session timestamps
  const hourlyHeatmap = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      focusSec: 0,
    }));

    if (range === 'today' && summary?.buckets.length === 24) {
      summary.buckets.forEach((b, idx) => {
        if (hours[idx]) {
          hours[idx].focusSec += b.focusedSec + b.productiveSec;
        }
      });
    }

    sessions.forEach((s) => {
      const d = new Date(s.startedAt || s.endedAt || '');
      if (!Number.isNaN(d.getTime())) {
        const h = d.getHours();
        if (hours[h]) {
          hours[h].focusSec += Math.max(0, Number(s.actualMinutes) || 0) * 60;
        }
      }
    });

    const maxSec = Math.max(1, ...hours.map((item) => item.focusSec));
    return { hours, maxSec };
  }, [range, summary, sessions]);

  const milestones = useMemo(
    () => [
      {
        id: 'first',
        label: v3('milestoneFirstSession'),
        unlocked: sessionStats.completedSessions >= 1,
        progressLabel: `${formatLocaleNumber(locale, Math.min(1, sessionStats.completedSessions), 0)} / 1`,
        sides: 4,
      },
      {
        id: 'ten_h',
        label: v3('milestoneTenHours'),
        unlocked: sessionStats.deepWorkHours >= 10,
        progressLabel: `${formatLocaleNumber(locale, sessionStats.deepWorkHours, 1)} / 10h`,
        sides: 6,
      },
      {
        id: 'fifty_h',
        label: v3('milestoneFiftyHours'),
        unlocked: sessionStats.deepWorkHours >= 50,
        progressLabel: `${formatLocaleNumber(locale, sessionStats.deepWorkHours, 1)} / 50h`,
        sides: 8,
      },
      {
        id: 'parried',
        label: v3('milestoneZeroDrift'),
        unlocked: sessionStats.interceptionsBlocked >= 5,
        progressLabel: `${formatLocaleNumber(locale, Math.min(5, sessionStats.interceptionsBlocked), 0)} / 5`,
        sides: 3,
      },
    ],
    [locale, sessionStats, v3],
  );

  const peakBucket = useMemo(() => {
    if (!summary || summary.buckets.length === 0) return null;
    return summary.buckets.reduce(
      (best, cur) => (cur.totalSec > best.totalSec ? cur : best),
      summary.buckets[0],
    );
  }, [summary]);

  const blockedSet = useMemo(() => {
    const s = new Set<string>();
    (activePolicy?.blockedProcesses ?? []).forEach((exe) => s.add(exe.trim().toLowerCase()));
    return s;
  }, [activePolicy]);

  const totalSec = summary?.totalSeconds ?? 0;
  const cat = summary?.categories ?? {
    focusedSec: 0,
    productiveSec: 0,
    neutralSec: 0,
    distractingSec: 0,
  };
  const catDenom = Math.max(1, cat.focusedSec + cat.productiveSec + cat.neutralSec + cat.distractingSec);

  const score = summary?.focusScore ?? 0;
  const animatedScore = useAnimatedNumber(summary?.hasData ? score : 0, 520);
  const scoreRingR = 38;
  const scoreRingC = 2 * Math.PI * scoreRingR;
  const scoreOffset = scoreRingC * (1 - Math.min(100, Math.max(0, score)) / 100);

  const hUnit = dx('hourUnit');
  const mUnit = dx('minUnit');
  const topAppMax = Math.max(1, ...(summary?.topApps.map((a) => a.seconds) ?? [1]));

  const RANGES: Array<{ id: 'today' | '7d' | '30d'; label: string }> = [
    { id: 'today', label: v3('insightsToday') },
    { id: '7d', label: v3('insights7Days') },
    { id: '30d', label: v3('insights30Days') },
  ];

  return (
    <motion.div
      style={{ display: 'flex', flexDirection: 'column', gap: 24 }}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_DEFAULT}
    >
      {/* Top Hero Card */}
      <section
        className="parry-surface"
        style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 22 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)', letterSpacing: '0.02em' }}>
              {v3('screenTimeLabel')}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginTop: 4 }}>
              <span
                className="tabular display-tight"
                style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.04em', lineHeight: 1 }}
              >
                {summary?.hasData ? formatDurationHuman(totalSec, hUnit, mUnit) : `0${mUnit}`}
              </span>
              {summary?.deltaPercent !== null && summary?.deltaPercent !== undefined && (
                <span
                  className={`parry-badge tabular ${
                    summary.deltaPercent <= 0 ? 'parry-badge-active' : 'parry-badge-warn'
                  }`}
                >
                  {summary.deltaPercent > 0 ? `+${summary.deltaPercent}%` : `${summary.deltaPercent}%`} {v3('vsPrevious')}
                </span>
              )}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8, fontSize: 12.5, color: 'var(--ink-2)' }}>
              <span className="tabular">
                {v3('dailyAvgLabel')}: {formatDurationHuman(summary?.dailyAverageSeconds ?? 0, hUnit, mUnit)}
              </span>
              <span className="tabular">
                {v3('appPickupsLabel')}: {formatLocaleNumber(locale, summary?.pickups ?? 0, 0)}
              </span>
              {peakBucket && peakBucket.totalSec > 0 && (
                <span className="tabular">
                  {v3('peakHourLabel')}: {peakBucket.label}
                </span>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
            {/* Segmented Range Pill with motion layoutId */}
            <div
              style={{
                display: 'inline-flex',
                padding: 4,
                borderRadius: 9999,
                backgroundColor: 'var(--s-low)',
                border: '1px solid var(--hairline)',
                gap: 2,
              }}
            >
              {RANGES.map((item) => {
                const active = range === item.id;
                return (
                  <motion.button
                    key={item.id}
                    whileTap={TAP_PRESS}
                    transition={SPRING_FAST}
                    type="button"
                    onClick={() => setRange(item.id)}
                    style={{
                      position: 'relative',
                      height: 30,
                      padding: '0 14px',
                      borderRadius: 9999,
                      border: 'none',
                      background: 'transparent',
                      color: active ? 'var(--ink)' : 'var(--ink-2)',
                      fontSize: 12.5,
                      fontWeight: active ? 600 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId="insights-range-pill"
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
                    <span style={{ position: 'relative', zIndex: 1 }}>{item.label}</span>
                  </motion.button>
                );
              })}
            </div>

            {/* Auto-Calculated Focus Score Ring */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ position: 'relative', width: 92, height: 92 }}>
                <svg width="92" height="92" viewBox="0 0 92 92" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="46" cy="46" r={scoreRingR} fill="none" stroke="var(--s-high)" strokeWidth="7" />
                  <circle
                    cx="46"
                    cy="46"
                    r={scoreRingR}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={scoreRingC}
                    strokeDashoffset={summary?.hasData ? scoreOffset : scoreRingC}
                    style={{ transition: 'stroke-dashoffset 520ms var(--spring-fluid)' }}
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
                  }}
                >
                  <span className="tabular display-tight" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1 }}>
                    {summary?.hasData ? formatLocaleNumber(locale, Math.round(animatedScore), 0) : '--'}
                  </span>
                </div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{v3('focusScoreLabel')}</div>
                <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>
                  {score >= 75 ? v3('catFocused') : score >= 45 ? v3('catProductive') : v3('catNeutral')}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Segmented Category Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div
            style={{
              height: 10,
              borderRadius: 9999,
              backgroundColor: 'var(--s-low)',
              overflow: 'hidden',
              display: 'flex',
              gap: 2,
            }}
          >
            {summary?.hasData ? (
              <>
                {cat.focusedSec > 0 && (
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={SPRING_DEFAULT}
                    style={{
                      transformOrigin: 'left',
                      width: `${(cat.focusedSec / catDenom) * 100}%`,
                      backgroundColor: 'var(--cat-focused)',
                    }}
                  />
                )}
                {cat.productiveSec > 0 && (
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={SPRING_DEFAULT}
                    style={{
                      transformOrigin: 'left',
                      width: `${(cat.productiveSec / catDenom) * 100}%`,
                      backgroundColor: 'var(--cat-productive)',
                    }}
                  />
                )}
                {cat.neutralSec > 0 && (
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={SPRING_DEFAULT}
                    style={{
                      transformOrigin: 'left',
                      width: `${(cat.neutralSec / catDenom) * 100}%`,
                      backgroundColor: 'var(--cat-neutral)',
                    }}
                  />
                )}
                {cat.distractingSec > 0 && (
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={SPRING_DEFAULT}
                    style={{
                      transformOrigin: 'left',
                      width: `${(cat.distractingSec / catDenom) * 100}%`,
                      backgroundColor: 'var(--cat-distracting)',
                    }}
                  />
                )}
              </>
            ) : null}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, fontSize: 12.5 }}>
            {[
              { label: v3('catFocused'), sec: cat.focusedSec, color: 'var(--cat-focused)' },
              { label: v3('catProductive'), sec: cat.productiveSec, color: 'var(--cat-productive)' },
              { label: v3('catNeutral'), sec: cat.neutralSec, color: 'var(--cat-neutral)' },
              { label: v3('catDistracting'), sec: cat.distractingSec, color: 'var(--cat-distracting)' },
            ].map((item) => (
              <div key={item.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <span style={{ width: 9, height: 9, borderRadius: 9999, backgroundColor: item.color }} />
                <span style={{ color: 'var(--ink-2)' }}>{item.label}</span>
                <span className="tabular" style={{ fontWeight: 600 }}>
                  {formatDurationHuman(item.sec, hUnit, mUnit)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Attention Recovery & Streak Strip */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 14 }}>
        {[
          {
            label: v3('currentStreakLabel'),
            value: `${formatLocaleNumber(locale, sessionStats.currentStreakDays, 0)}${v3('daysUnit')}`,
            icon: <Flame size={15} style={{ color: 'var(--status-warn)' }} />,
          },
          {
            label: v3('avgBlockLabel'),
            value: `${formatLocaleNumber(locale, avgBlockMin, 0)}${mUnit}`,
            icon: <Clock size={15} style={{ color: 'var(--accent)' }} />,
          },
          {
            label: v3('interceptionsPreventedLabel'),
            value: formatLocaleNumber(locale, sessionStats.interceptionsBlocked, 0),
            icon: <ShieldCheck size={15} style={{ color: 'var(--status-active)' }} />,
          },
          {
            label: v3('completionRateLabel'),
            value: `${formatLocaleNumber(locale, sessionStats.completionRate, 0)}%`,
            icon: <TrendingUp size={15} style={{ color: 'var(--accent)' }} />,
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="parry-surface-low"
            style={{
              padding: '16px 18px',
              borderRadius: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, color: 'var(--ink-2)' }}>
              <span>{metric.label}</span>
              {metric.icon}
            </div>
            <div className="tabular display-tight" style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.1 }}>
              {metric.value}
            </div>
          </div>
        ))}
      </section>

      {!summary?.hasData && (
        <div
          className="parry-surface-low"
          style={{
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            fontSize: 13,
            color: 'var(--ink-2)',
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 9999,
              backgroundColor: 'var(--status-active)',
              flexShrink: 0,
            }}
          />
          <Activity size={16} />
          <span>{v3('warmingUpBanner')}</span>
        </div>
      )}

      {/* Hourly / Daily Recharts Stacked Usage & Focus Velocity Spline */}
      <section className="parry-surface" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h3 className="display-tight" style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>
              {t('velocityTitle')}
            </h3>
            <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)' }}>
              {range === 'today' ? '24h' : range === '7d' ? v3('insights7Days') : v3('insights30Days')}
            </span>
          </div>
          <div style={{ display: 'inline-flex', padding: 3, borderRadius: 9999, backgroundColor: 'var(--s-low)', border: '1px solid var(--hairline)', gap: 2 }}>
            {(['stacked', 'velocity'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`parry-btn ${chartMode === mode ? 'parry-btn-tonal' : 'parry-btn-ghost'}`}
                style={{ height: 28, padding: '0 12px', fontSize: 12 }}
                onClick={() => setChartMode(mode)}
              >
                {mode === 'stacked' ? v3('screenTimeLabel') : v3('catFocused')}
              </button>
            ))}
          </div>
        </div>

        <div style={{ width: '100%', height: 224 }}>
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === 'stacked' ? (
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="var(--hairline)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--ink-2)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval={range === 'today' ? 3 : 'preserveStartEnd'}
                />
                <YAxis tick={{ fill: 'var(--ink-2)', fontSize: 11 }} axisLine={false} tickLine={false} unit={mUnit} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{
                    backgroundColor: 'var(--s)',
                    border: '1px solid var(--hairline-strong)',
                    borderRadius: 12,
                    color: 'var(--ink)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="focusedMin" name={v3('catFocused')} stackId="a" fill="var(--cat-focused)" />
                <Bar dataKey="productiveMin" name={v3('catProductive')} stackId="a" fill="var(--cat-productive)" />
                <Bar dataKey="neutralMin" name={v3('catNeutral')} stackId="a" fill="var(--cat-neutral)" />
                <Bar dataKey="distractingMin" name={v3('catDistracting')} stackId="a" fill="var(--cat-distracting)" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : (
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="parryVelocityGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--accent)" stopOpacity={0.34} />
                    <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--hairline)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--ink-2)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval={range === 'today' ? 3 : 'preserveStartEnd'}
                />
                <YAxis tick={{ fill: 'var(--ink-2)', fontSize: 11 }} axisLine={false} tickLine={false} unit={mUnit} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--s)',
                    border: '1px solid var(--hairline-strong)',
                    borderRadius: 12,
                    color: 'var(--ink)',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="depthMin"
                  name={v3('catFocused')}
                  stroke="var(--accent)"
                  strokeWidth={2}
                  fill="url(#parryVelocityGrad)"
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        </div>
      </section>

      {/* Peak Focus Hours Heatmap + Focus Milestones */}
      <div className="parry-grid-12">
        <section className="parry-surface col-span-7" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 }}>
            <h3 className="display-tight" style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
              {v3('heatmapTitle')}
            </h3>
            <span style={{ fontSize: 12, color: 'var(--ink-2)' }}>{v3('heatmapSub')}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 6 }}>
            {hourlyHeatmap.hours.map((cell) => {
              const ratio = cell.focusSec / hourlyHeatmap.maxSec;
              const bg =
                cell.focusSec === 0
                  ? 'var(--s-low)'
                  : ratio < 0.35
                    ? 'var(--accent-tonal)'
                    : ratio < 0.7
                      ? 'var(--accent)'
                      : 'var(--status-active)';
              return (
                <motion.div
                  key={cell.hour}
                  whileHover={{ scale: 1.14, y: -2 }}
                  transition={SPRING_FAST}
                  title={`${cell.label} · ${formatDurationHuman(cell.focusSec, hUnit, mUnit)}`}
                  style={{
                    borderRadius: 8,
                    padding: '8px 4px',
                    backgroundColor: bg,
                    border: '1px solid var(--hairline)',
                    textAlign: 'center',
                    cursor: 'default',
                  }}
                >
                  <span className="tabular" style={{ fontSize: 10.5, color: cell.focusSec > 0 ? 'var(--ink)' : 'var(--ink-2)' }}>
                    {String(cell.hour).padStart(2, '0')}
                  </span>
                </motion.div>
              );
            })}
          </div>
        </section>

        <section className="parry-surface-low col-span-5" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Award size={16} style={{ color: 'var(--accent)' }} />
            <h3 className="display-tight" style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>
              {v3('milestonesTitle')}
            </h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {milestones.map((m) => (
              <motion.div
                key={m.id}
                whileHover={{ y: -2, scale: 1.015 }}
                transition={SPRING_FAST}
                className="parry-surface"
                style={{
                  padding: 12,
                  borderRadius: 12,
                  opacity: m.unlocked ? 1 : 0.65,
                  borderColor: m.unlocked ? 'var(--accent-border)' : 'var(--hairline)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                    <polygon
                      points={
                        m.sides === 3
                          ? '12,3 21,19 3,19'
                          : m.sides === 4
                            ? '12,2 22,12 12,22 2,12'
                            : m.sides === 6
                              ? '12,2 20.5,7 20.5,17 12,22 3.5,17 3.5,7'
                              : '8,2 16,2 22,8 22,16 16,22 8,22 2,16 2,8'
                      }
                      fill={m.unlocked ? 'var(--accent-tonal)' : 'none'}
                      stroke={m.unlocked ? 'var(--accent)' : 'var(--ink-2)'}
                      strokeWidth="1.75"
                    />
                  </svg>
                  <span className="tabular" style={{ fontSize: 11, color: 'var(--ink-2)' }}>
                    {m.progressLabel}
                  </span>
                </div>
                <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.3 }}>{m.label}</div>
                <div style={{ fontSize: 11, color: m.unlocked ? 'var(--status-active)' : 'var(--ink-2)' }}>
                  {m.unlocked ? v3('milestoneUnlocked') : v3('milestoneLocked')}
                </div>
              </motion.div>
            ))}
          </div>
        </section>
      </div>

      {/* Most Used Apps Ranked List w/ Real Icons + 1-Tap Shield Toggle */}
      <section className="parry-surface" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h3 className="display-tight" style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>
          {v3('mostUsedAppsTitle')}
        </h3>

        {!summary || summary.topApps.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--ink-2)', padding: '6px 0' }}>
            {v3('warmingUpBanner')}
          </div>
        ) : (
          <motion.div
            variants={STAGGER_CONTAINER}
            initial="initial"
            animate="animate"
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
          >
            <AnimatePresence mode="popLayout">
              {summary.topApps.map((app) => {
                const isShielded = blockedSet.has(app.exeName.trim().toLowerCase());
                const barWidth = Math.max(4, Math.round((app.seconds / topAppMax) * 100));
                return (
                  <motion.div
                    key={app.appId}
                    layout
                    variants={STAGGER_ITEM}
                    whileHover={{ y: -2 }}
                    transition={SPRING_FAST}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(160px, 1.3fr) minmax(80px, 1fr) 78px auto',
                      alignItems: 'center',
                      gap: 14,
                      padding: '10px 12px',
                      borderRadius: 12,
                      backgroundColor: 'var(--s-low)',
                      border: '1px solid var(--hairline)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <AppIconTile name={app.name} iconDataUrl={app.iconDataUrl} size={28} />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: 13,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {app.name}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{app.category}</div>
                      </div>
                    </div>

                    <div style={{ height: 7, borderRadius: 9999, backgroundColor: 'var(--s-high)', overflow: 'hidden' }}>
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={SPRING_DEFAULT}
                        style={{
                          transformOrigin: 'left',
                          height: '100%',
                          width: `${barWidth}%`,
                          borderRadius: 9999,
                          backgroundColor: isShielded ? 'var(--status-warn)' : 'var(--accent)',
                        }}
                      />
                    </div>

                    <span className="tabular" style={{ fontSize: 12.5, fontWeight: 600, textAlign: 'right' }}>
                      {formatDurationHuman(app.seconds, hUnit, mUnit)}
                    </span>

                    <motion.button
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      type="button"
                      className={`parry-btn ${isShielded ? 'parry-btn-tonal' : ''}`}
                      style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                      onClick={() => onToggleShieldApp(app.exeName, app.name)}
                    >
                      {isShielded ? <ShieldCheck size={13} /> : <Shield size={13} />}
                      <span>{isShielded ? v3('shieldedAction') : v3('shieldAction')}</span>
                    </motion.button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </section>
    </motion.div>
  );
}
