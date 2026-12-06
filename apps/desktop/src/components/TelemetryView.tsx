import { useMemo, useState } from 'react';
import {
  IconPlay,
  IconTelemetry,
  formatLocaleDate,
  formatLocaleNumber,
  type FocusSession,
  type Locale,
  type TranslateFn,
} from '@parry/shared';
import { createDesktopExtraTranslator } from '../desktopI18n';

interface TelemetryViewProps {
  sessions: FocusSession[];
  locale: Locale;
  t: TranslateFn;
  onStartFocus: () => void;
}

const MILESTONES = [
  { id: 'quartz', hours: 1, sides: 4 },
  { id: 'prism', hours: 5, sides: 6 },
  { id: 'obsidian', hours: 25, sides: 8 },
  { id: 'titanium', hours: 100, sides: 10 },
  { id: 'monolith', hours: 250, sides: 12 },
];

function isoDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function gemPolygon(sides: number, r = 18): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i += 1) {
    const angle = (Math.PI * 2 * i) / sides - Math.PI / 2;
    pts.push(`${(24 + Math.cos(angle) * r).toFixed(1)},${(24 + Math.sin(angle) * r).toFixed(1)}`);
  }
  return pts.join(' ');
}

export function TelemetryView({ sessions, locale, t, onStartFocus }: TelemetryViewProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const [range, setRange] = useState<7 | 14 | 30>(14);
  const [hoverBarIdx, setHoverBarIdx] = useState<number | null>(null);
  const [hoverHeatCell, setHoverHeatCell] = useState<{ date: string; minutes: number } | null>(null);

  const metrics = useMemo(() => {
    const totalMinutes = sessions.reduce((acc, s) => acc + s.actualMinutes, 0);
    const totalInterceptions = sessions.reduce((acc, s) => acc + s.interceptionsBlocked, 0);
    const completedCount = sessions.filter((s) => s.completed).length;
    const completionRate =
      sessions.length > 0 ? Math.round((completedCount / sessions.length) * 100) : 0;
    const avgRatio =
      sessions.length > 0
        ? sessions.reduce(
            (acc, s) => acc + Math.min(1, s.actualMinutes / Math.max(1, s.plannedMinutes)),
            0,
          ) / sessions.length
        : 0;
    const focusIndex = sessions.length > 0 ? Math.round(completionRate * 0.6 + avgRatio * 40) : 0;

    return {
      focusIndex,
      deepWorkHours: Math.round((totalMinutes / 60) * 10) / 10,
      totalInterceptions,
      completionRate,
    };
  }, [sessions]);

  const series = useMemo(() => {
    const today = new Date();
    const days: Array<{ date: string; minutes: number; interceptions: number }> = [];
    for (let i = range - 1; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = isoDateKey(d);
      const daySessions = sessions.filter((s) => s.startedAt.slice(0, 10) === key);
      days.push({
        date: key,
        minutes: daySessions.reduce((a, s) => a + s.actualMinutes, 0),
        interceptions: daySessions.reduce((a, s) => a + s.interceptionsBlocked, 0),
      });
    }
    return days;
  }, [sessions, range]);

  const heatmap = useMemo(() => {
    const today = new Date();
    const cells: Array<{ date: string; minutes: number }> = [];
    for (let i = 89; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = isoDateKey(d);
      const minutes = sessions
        .filter((s) => s.startedAt.slice(0, 10) === key)
        .reduce((a, s) => a + s.actualMinutes, 0);
      cells.push({ date: key, minutes });
    }
    return cells;
  }, [sessions]);

  const policyDist = useMemo(() => {
    const map = new Map<string, number>();
    sessions.forEach((s) => {
      map.set(s.policyName, (map.get(s.policyName) ?? 0) + s.actualMinutes);
    });
    const total = Array.from(map.values()).reduce((a, b) => a + b, 0);
    const palette = ['var(--accent)', 'var(--status-active)', 'var(--status-warn)', 'var(--ink-2)'];
    return Array.from(map.entries()).map(([name, minutes], i) => ({
      name,
      minutes,
      pct: total > 0 ? Math.round((minutes / total) * 100) : 0,
      color: palette[i % palette.length],
    }));
  }, [sessions]);

  if (sessions.length === 0) {
    return (
      <div
        className="parry-surface parry-enter"
        style={{
          padding: 44,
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
            borderRadius: 14,
            backgroundColor: 'var(--accent-tonal)',
            color: 'var(--accent-text)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <IconTelemetry size={22} />
        </div>
        <h2 className="display-tight" style={{ margin: 0, fontSize: 19, fontWeight: 600 }}>
          {t('noSessionsTitle')}
        </h2>
        <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', maxWidth: 440 }}>
          {t('noSessionsAction')}
        </p>
        <button
          type="button"
          className="parry-btn parry-btn-primary parry-btn-lg"
          data-track-id="telemetry-empty-start"
          onClick={onStartFocus}
        >
          <IconPlay size={16} />
          {t('startSession')}
        </button>
      </div>
    );
  }

  const maxMin = Math.max(30, ...series.map((d) => d.minutes));
  const maxInt = Math.max(1, ...series.map((d) => d.interceptions));
  const sparkPoints = series
    .map((d, i) => {
      const x = (i / Math.max(1, series.length - 1)) * 72;
      const y = 22 - (d.minutes / maxMin) * 18;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }} className="parry-enter">
      {/* 1. KPI Strip with inline sparklines */}
      <div
        className="parry-surface"
        style={{
          padding: 20,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 16,
        }}
      >
        {[
          {
            label: t('focusIndex'),
            val: formatLocaleNumber(locale, metrics.focusIndex, 0),
            color: 'var(--accent)',
          },
          {
            label: t('deepWorkHours'),
            val: `${formatLocaleNumber(locale, metrics.deepWorkHours, 1)}${dx('hourUnit')}`,
            color: 'var(--status-active)',
          },
          {
            label: t('interceptionsBlocked'),
            val: formatLocaleNumber(locale, metrics.totalInterceptions, 0),
            color: 'var(--status-warn)',
          },
          {
            label: t('completionRate'),
            val: `${formatLocaleNumber(locale, metrics.completionRate, 0)}%`,
            color: 'var(--ink)',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 8px' }}
          >
            <div>
              <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{kpi.label}</div>
              <div className="tabular display-tight" style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
                {kpi.val}
              </div>
            </div>
            <svg width="76" height="26" viewBox="0 0 76 26">
              <polyline
                fill="none"
                stroke={kpi.color}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={sparkPoints}
              />
            </svg>
          </div>
        ))}
      </div>

      {/* 2. Focus Pace & Distractions Paused */}
      <div className="parry-grid-12">
        <section
          className="parry-surface col-span-8"
          style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 600 }}>{t('velocityTitle')}</span>
            <div style={{ display: 'flex', gap: 6 }}>
              {([7, 14, 30] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  className={`parry-btn ${range === r ? 'parry-btn-primary' : ''}`}
                  style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                  onClick={() => setRange(r)}
                >
                  {r === 7 ? t('range7d') : r === 14 ? t('range14d') : t('range30d')}
                </button>
              ))}
            </div>
          </div>

          <div style={{ position: 'relative' }}>
            <svg
              viewBox="0 0 560 200"
              style={{ width: '100%', height: 210, overflow: 'visible' }}
              onMouseLeave={() => setHoverBarIdx(null)}
            >
              {series.map((d, idx) => {
                const slot = 540 / series.length;
                const barW = Math.max(6, slot * 0.58);
                const x = 10 + idx * slot + (slot - barW) / 2;
                const h = Math.max(4, (d.minutes / maxMin) * 150);
                const y = 175 - h;
                const dist = hoverBarIdx === null ? 99 : Math.abs(hoverBarIdx - idx);
                const scaleY = dist === 0 ? 1.06 : dist === 1 ? 1.024 : 1;
                const opacity = hoverBarIdx === null ? 0.85 : dist === 0 ? 1 : dist === 1 ? 0.72 : 0.4;
                return (
                  <g key={d.date} onMouseEnter={() => setHoverBarIdx(idx)} style={{ cursor: 'pointer' }}>
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={4}
                      fill="var(--accent)"
                      opacity={opacity}
                      style={{
                        transformOrigin: `${x + barW / 2}px 175px`,
                        transform: `scaleY(${scaleY})`,
                        transition: 'transform 200ms var(--spring-fast), opacity 160ms var(--ease-effect)',
                      }}
                    />
                  </g>
                );
              })}

              <polyline
                fill="none"
                stroke="var(--status-warn)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={series
                  .map((d, idx) => {
                    const slot = 540 / series.length;
                    const cx = 10 + idx * slot + slot / 2;
                    const cy = 170 - (d.interceptions / maxInt) * 130;
                    return `${cx.toFixed(1)},${cy.toFixed(1)}`;
                  })
                  .join(' ')}
              />
            </svg>

            {hoverBarIdx !== null && series[hoverBarIdx] && (
              <div
                className="parry-surface-high tabular"
                style={{ position: 'absolute', top: 8, right: 8, padding: '6px 10px', fontSize: 12 }}
              >
                {formatLocaleDate(locale, series[hoverBarIdx].date)} ·{' '}
                {formatLocaleNumber(locale, series[hoverBarIdx].minutes, 0)}
                {dx('minUnit')} · {formatLocaleNumber(locale, series[hoverBarIdx].interceptions, 0)}
              </div>
            )}
          </div>
        </section>

        {/* Rule Distribution Donut */}
        <section
          className="parry-surface-low col-span-4"
          style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <span style={{ fontWeight: 600 }}>{t('distributionTitle')}</span>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="148" height="148" viewBox="0 0 148 148">
              {(() => {
                const r = 52;
                const c = 2 * Math.PI * r;
                let offset = 0;
                return policyDist.map((seg) => {
                  const len = (seg.pct / 100) * c;
                  const node = (
                    <circle
                      key={seg.name}
                      cx="74"
                      cy="74"
                      r={r}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={`${len} ${c - len}`}
                      strokeDashoffset={-offset}
                      transform="rotate(-90 74 74)"
                    />
                  );
                  offset += len;
                  return node;
                });
              })()}
            </svg>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {policyDist.map((seg) => (
              <div key={seg.name} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 9999, backgroundColor: seg.color }} />
                  {seg.name}
                </span>
                <span className="tabular" style={{ color: 'var(--ink-2)' }}>
                  {formatLocaleNumber(locale, seg.minutes, 0)}
                  {dx('minUnit')} ({formatLocaleNumber(locale, seg.pct, 0)}%)
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 3. 90-day Focus Calendar + Milestones */}
      <div className="parry-grid-12">
        <section
          className="parry-surface col-span-7"
          style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontWeight: 600 }}>{t('heatmapTitle')}</span>
            <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)' }}>
              {hoverHeatCell
                ? `${formatLocaleDate(locale, hoverHeatCell.date)} · ${formatLocaleNumber(locale, hoverHeatCell.minutes, 0)}${dx('minUnit')}`
                : `${formatLocaleNumber(locale, 90, 0)}${dx('dayUnit')}`}
            </span>
          </div>
          <div
            style={{ display: 'grid', gridTemplateColumns: 'repeat(18, minmax(0, 1fr))', gap: 4 }}
            onMouseLeave={() => setHoverHeatCell(null)}
          >
            {heatmap.map((cell) => {
              const intensity =
                cell.minutes === 0
                  ? 'var(--s-high)'
                  : cell.minutes < 45
                    ? 'var(--accent-tonal)'
                    : cell.minutes < 120
                      ? 'var(--accent)'
                      : 'var(--status-active)';
              return (
                <div
                  key={cell.date}
                  onMouseEnter={() => setHoverHeatCell(cell)}
                  style={{
                    height: 16,
                    borderRadius: 4,
                    backgroundColor: intensity,
                    border: '1px solid var(--hairline)',
                    cursor: 'pointer',
                  }}
                />
              );
            })}
          </div>
        </section>

        {/* Minimal Geometric SVG Milestones */}
        <section
          className="parry-surface-low col-span-5"
          style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div>
            <div style={{ fontWeight: 600 }}>{t('milestonesTitle')}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 2 }}>{t('milestonesSubtitle')}</div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, paddingTop: 6 }}>
            {MILESTONES.map((m) => {
              const earned = metrics.deepWorkHours >= m.hours;
              return (
                <div
                  key={m.id}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    opacity: earned ? 1 : 0.35,
                  }}
                >
                  <svg width="48" height="48" viewBox="0 0 48 48">
                    <polygon
                      points={gemPolygon(m.sides, 18)}
                      fill={earned ? 'var(--accent-tonal)' : 'var(--s-high)'}
                      stroke={earned ? 'var(--accent)' : 'var(--hairline-strong)'}
                      strokeWidth="1.5"
                    />
                    <polygon
                      points={gemPolygon(m.sides, 9)}
                      fill="none"
                      stroke={earned ? 'var(--status-active)' : 'var(--hairline)'}
                      strokeWidth="1"
                    />
                  </svg>
                  <span className="tabular" style={{ fontSize: 11.5, color: earned ? 'var(--ink)' : 'var(--ink-2)' }}>
                    {formatLocaleNumber(locale, m.hours, 0)}
                    {dx('hourUnit')}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
