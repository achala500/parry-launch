import React, { useMemo, useState } from 'react';
import {
  IconCalendar,
  IconPlus,
  IconTrash,
  formatLocaleNumber,
  type EnforcementPolicy,
  type FocusSchedule,
  type Locale,
  type TranslateFn,
} from '@parry/shared';
import { createDesktopExtraTranslator, getLocalizedDayLabels } from '../desktopI18n';

interface SchedulesViewProps {
  schedules: FocusSchedule[];
  policies: EnforcementPolicy[];
  locale: Locale;
  t: TranslateFn;
  onSaveSchedules: (next: FocusSchedule[]) => void;
}

export function SchedulesView({
  schedules,
  policies,
  locale,
  t,
  onSaveSchedules,
}: SchedulesViewProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const dayLabels = useMemo(() => getLocalizedDayLabels(locale), [locale]);

  const [label, setLabel] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [durationMin, setDurationMin] = useState(90);
  const [policyId, setPolicyId] = useState(policies[0]?.id ?? '');
  const [days, setDays] = useState<number[]>([1, 2, 3, 4, 5]);

  const toggleDay = (day: number) => {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort(),
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (days.length === 0) return;
    const item: FocusSchedule = {
      id: `sch-${Date.now()}`,
      label: label.trim() || dx('defaultScheduleName'),
      days,
      startTime,
      durationMin,
      policyId: policyId || policies[0]?.id || '',
      enabled: true,
    };
    onSaveSchedules([item, ...schedules]);
    setLabel('');
  };

  return (
    <div className="parry-grid-12 parry-enter">
      <section
        className="parry-surface col-span-5"
        style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{t('createSchedule')}</h2>
        <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
              {t('scheduleLabel')}
            </label>
            <input
              type="text"
              data-no-track="true"
              className="parry-input"
              placeholder={dx('defaultScheduleName')}
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                {t('startTime')}
              </label>
              <input
                type="time"
                data-no-track="true"
                className="parry-input tabular"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                {t('durationMinutes')}
              </label>
              <input
                type="number"
                data-no-track="true"
                min={15}
                max={240}
                className="parry-input tabular"
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value) || 60)}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
              {t('policyLabel')}
            </label>
            <select
              data-no-track="true"
              className="parry-select"
              value={policyId}
              onChange={(e) => setPolicyId(e.target.value)}
            >
              {policies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
              {t('daysOfWeek')}
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {dayLabels.map((d, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`parry-btn ${days.includes(idx) ? 'parry-btn-primary' : ''}`}
                  style={{ height: 32, padding: '0 10px', fontSize: 12 }}
                  onClick={() => toggleDay(idx)}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <button type="submit" className="parry-btn parry-btn-primary" data-track-id="schedules-create">
            <IconPlus size={15} />
            {t('createSchedule')}
          </button>
        </form>
      </section>

      <section
        className="parry-surface-low col-span-7"
        style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 16 }}>
          <IconCalendar size={18} />
          <span>{t('schedulesTitle')}</span>
        </div>

        {schedules.length === 0 ? (
          <div
            style={{
              padding: 20,
              borderRadius: 12,
              border: '1px dashed var(--hairline-strong)',
              color: 'var(--ink-2)',
              fontSize: 13,
            }}
          >
            {t('noSchedules')}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {schedules.map((sch) => (
              <div
                key={sch.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: 14,
                  borderRadius: 12,
                  backgroundColor: 'var(--s)',
                  border: '1px solid var(--hairline)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{sch.label}</div>
                  <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 2 }}>
                    {sch.startTime} · {formatLocaleNumber(locale, sch.durationMin, 0)}
                    {dx('minUnit')} · {sch.days.map((d) => dayLabels[d]).join(', ')}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={sch.enabled}
                    aria-label={sch.label}
                    data-checked={sch.enabled}
                    className="parry-switch"
                    onClick={() =>
                      onSaveSchedules(
                        schedules.map((item) =>
                          item.id === sch.id ? { ...item, enabled: !item.enabled } : item,
                        ),
                      )
                    }
                  >
                    <span className="parry-switch-thumb" />
                  </button>
                  <button
                    type="button"
                    className="parry-btn parry-btn-ghost"
                    style={{ width: 34, height: 34, padding: 0 }}
                    onClick={() => onSaveSchedules(schedules.filter((item) => item.id !== sch.id))}
                    aria-label={dx('deleteScheduleLabel')}
                  >
                    <IconTrash size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
