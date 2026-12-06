import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  createTranslator,
  formatLocaleNumber,
  type EnforcementPolicy,
  type FocusSchedule,
  type InstalledApp,
  type Locale,
  type SessionDifficulty,
  type TranslateFn,
} from '@parry/shared';
import { ESSENTIAL_ALWAYS_ALLOWED_INFO } from '../bridge';
import { createDesktopExtraTranslator, getLocalizedDayLabels } from '../desktopI18n';
import { createV3Translator } from '../v3Labels';
import { AppIconTile } from './AppIconTile';

interface RulesViewProps {
  policies: EnforcementPolicy[];
  schedules: FocusSchedule[];
  apps: InstalledApp[];
  scanningApps: boolean;
  locale: Locale;
  t: TranslateFn;
  onSavePolicy: (policy: EnforcementPolicy) => void;
  onDeletePolicy: (id: string) => void;
  onSaveSchedules: (schedules: FocusSchedule[]) => void;
  onRefreshApps: () => void;
}

const CATEGORIES = [
  'All',
  'Open Now',
  'Browsers',
  'Social & Chat',
  'Gaming',
  'Media',
  'Productivity',
  'Other',
] as const;

export function RulesView({
  policies,
  schedules,
  apps,
  scanningApps,
  locale,
  t,
  onSavePolicy,
  onDeletePolicy,
  onSaveSchedules,
  onRefreshApps,
}: RulesViewProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const v3 = useMemo(() => createV3Translator(locale), [locale]);
  const fallbackT = useMemo(() => createTranslator(locale), [locale]);
  const tr = t ?? fallbackT;

  const [selectedId, setSelectedId] = useState<string>(policies[0]?.id ?? '');
  const active = policies.find((p) => p.id === selectedId) ?? policies[0];

  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('All');
  const [keywordInput, setKeywordInput] = useState('');
  const [newRuleName, setNewRuleName] = useState(active?.name ?? '');

  // Schedule form state
  const [schLabel, setSchLabel] = useState('');
  const [schStart, setSchStart] = useState('09:00');
  const [schEnd, setSchEnd] = useState('11:30');
  const [schDays, setSchDays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [schPolicyId, setSchPolicyId] = useState<string>(active?.id ?? policies[0]?.id ?? '');

  const dayNames = useMemo(() => getLocalizedDayLabels(locale), [locale]);

  const categoryLabel = (cat: string) => {
    switch (cat) {
      case 'All':
        return v3('catAll');
      case 'Open Now':
        return v3('catOpenNow');
      case 'Browsers':
        return v3('catBrowsers');
      case 'Social & Chat':
        return v3('catSocial');
      case 'Gaming':
        return v3('catGaming');
      case 'Media':
        return v3('catMedia');
      case 'Productivity':
        return v3('catProductivity');
      default:
        return v3('catOther');
    }
  };

  const blockedSet = useMemo(() => {
    const set = new Set<string>();
    (active?.blockedProcesses ?? []).forEach((exe) => set.add(exe.trim().toLowerCase()));
    return set;
  }, [active]);

  const alwaysAllowedSet = useMemo(() => {
    const set = new Set<string>();
    (active?.alwaysAllowedExes ?? []).forEach((exe) => set.add(exe.trim().toLowerCase()));
    return set;
  }, [active]);

  const filteredApps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return apps.filter((app) => {
      if (catFilter === 'Open Now' && !app.isRunning) return false;
      if (catFilter !== 'All' && catFilter !== 'Open Now' && app.category !== catFilter) {
        return false;
      }
      if (q && !app.name.toLowerCase().includes(q) && !app.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [apps, catFilter, searchQuery]);

  const handleToggleApp = (app: InstalledApp) => {
    if (!active) return;
    const key = app.exeName.trim().toLowerCase();
    const isBlocked = blockedSet.has(key);
    const nextBlocked = isBlocked
      ? active.blockedProcesses.filter((item) => item.trim().toLowerCase() !== key)
      : [...active.blockedProcesses, app.exeName];

    // If newly blocked, make sure it's removed from user-pinned alwaysAllowed
    const nextAllowed = isBlocked
      ? active.alwaysAllowedExes ?? []
      : (active.alwaysAllowedExes ?? []).filter((item) => item.trim().toLowerCase() !== key);

    onSavePolicy({
      ...active,
      blockedProcesses: nextBlocked,
      alwaysAllowedExes: nextAllowed,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleAlwaysAllowed = (app: InstalledApp) => {
    if (!active) return;
    const key = app.exeName.trim().toLowerCase();
    const isPinned = alwaysAllowedSet.has(key);
    const nextAllowed = isPinned
      ? (active.alwaysAllowedExes ?? []).filter((x) => x.trim().toLowerCase() !== key)
      : [...(active.alwaysAllowedExes ?? []), app.exeName];

    const nextBlocked = isPinned
      ? active.blockedProcesses
      : active.blockedProcesses.filter((x) => x.trim().toLowerCase() !== key);

    onSavePolicy({
      ...active,
      blockedProcesses: nextBlocked,
      alwaysAllowedExes: nextAllowed,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCreateRuleGroup = () => {
    const created: EnforcementPolicy = {
      id: `pol-${Date.now()}`,
      name: `${v3('newRuleGroup')} ${policies.length + 1}`,
      difficulty: 'timeout',
      blockedProcesses: ['Discord.exe', 'Steam.exe'],
      blockedTitleKeywords: [],
      alwaysAllowedExes: ['SystemSettings.exe', 'CalculatorApp.exe', 'PhoneExperienceHost.exe'],
      recoveryIntervalSec: 300,
      waitingRoomSec: 8,
      enabled: true,
      updatedAt: new Date().toISOString(),
    };
    onSavePolicy(created);
    setSelectedId(created.id);
    setNewRuleName(created.name);
  };

  const handleAddKeyword = (raw: string) => {
    if (!active) return;
    const clean = raw.trim().toLowerCase();
    if (!clean) return;
    const existing = active.blockedTitleKeywords ?? [];
    if (existing.some((k) => k.toLowerCase() === clean)) {
      setKeywordInput('');
      return;
    }
    onSavePolicy({
      ...active,
      blockedTitleKeywords: [...existing, clean],
      updatedAt: new Date().toISOString(),
    });
    setKeywordInput('');
  };

  const handleRemoveKeyword = (kw: string) => {
    if (!active) return;
    onSavePolicy({
      ...active,
      blockedTitleKeywords: (active.blockedTitleKeywords ?? []).filter((k) => k !== kw),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const [sh, sm] = schStart.split(':').map((n) => parseInt(n, 10) || 0);
    const [eh, em] = schEnd.split(':').map((n) => parseInt(n, 10) || 0);
    let diff = eh * 60 + em - (sh * 60 + sm);
    if (diff <= 0) diff += 24 * 60;
    const durationMin = Math.max(15, Math.min(480, diff));

    const created: FocusSchedule = {
      id: `sch-${Date.now()}`,
      label: schLabel.trim() || dx('defaultScheduleName'),
      days: schDays.length > 0 ? schDays : [1, 2, 3, 4, 5],
      startTime: schStart,
      endTime: schEnd,
      durationMin,
      policyId: schPolicyId || active?.id || policies[0]?.id || '',
      enabled: true,
    };
    onSaveSchedules([...schedules, created]);
    setSchLabel('');
  };

  const toggleDay = (d: number) => {
    setSchDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d].sort()));
  };

  return (
    <div className="parry-grid-12 parry-enter">
      {/* Left 7 Cols: Rule Groups + Opal Visual App Picker */}
      <section
        className="parry-surface col-span-7"
        style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 18 }}
      >
        {/* Rule Group Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 className="display-tight" style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
              {v3('appsPickerTitle')}
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 12.5, color: 'var(--ink-2)' }}>
              {v3('appsPickerSub')}
            </p>
          </div>
          <button
            type="button"
            className="parry-btn parry-btn-tonal"
            style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
            onClick={handleCreateRuleGroup}
          >
            <Plus size={14} />
            <span>{v3('newRuleGroup')}</span>
          </button>
        </div>

        {/* Rule Group Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {policies.map((p) => {
            const isSel = p.id === active?.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`parry-btn ${isSel ? 'parry-btn-primary' : ''}`}
                style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                onClick={() => {
                  setSelectedId(p.id);
                  setNewRuleName(p.name);
                  setSchPolicyId(p.id);
                }}
              >
                <ShieldCheck size={14} />
                <span>{p.name}</span>
                <span className="tabular" style={{ opacity: 0.78, fontSize: 11 }}>
                  ({p.blockedProcesses.length})
                </span>
              </button>
            );
          })}
        </div>

        {/* Rule Name + Session Tier Bar */}
        {active && (
          <div
            className="parry-surface-low"
            style={{
              padding: 12,
              borderRadius: 14,
              display: 'grid',
              gridTemplateColumns: '1fr 170px auto',
              gap: 10,
              alignItems: 'center',
            }}
          >
            <input
              type="text"
              data-no-track="true"
              className="parry-input"
              aria-label={tr('policyName')}
              value={selectedId === active.id ? newRuleName || active.name : active.name}
              onChange={(e) => {
                setNewRuleName(e.target.value);
                onSavePolicy({
                  ...active,
                  name: e.target.value || active.name,
                  updatedAt: new Date().toISOString(),
                });
              }}
              style={{ height: 36 }}
            />
            <select
              data-no-track="true"
              className="parry-select"
              aria-label={tr('difficultyLabel')}
              value={active.difficulty}
              onChange={(e) =>
                onSavePolicy({
                  ...active,
                  difficulty: e.target.value as SessionDifficulty,
                  updatedAt: new Date().toISOString(),
                })
              }
              style={{ height: 36 }}
            >
              <option value="standard">{tr('difficultyStandard')}</option>
              <option value="timeout">{tr('difficultyTimeout')}</option>
              <option value="deep_focus">{tr('difficultyDeepFocus')}</option>
            </select>
            {policies.length > 1 && (
              <button
                type="button"
                className="parry-btn parry-btn-danger"
                style={{ width: 36, height: 36, padding: 0 }}
                aria-label={tr('deletePolicy')}
                onClick={() => onDeletePolicy(active.id)}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        )}

        {/* Search + Refresh + Category Filter Chips */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--ink-2)',
                  pointerEvents: 'none',
                }}
              />
              <input
                type="search"
                data-no-track="true"
                className="parry-input"
                placeholder={v3('searchAppsPlaceholder')}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: 36, height: 38 }}
              />
            </div>
            <button
              type="button"
              className="parry-btn"
              disabled={scanningApps}
              onClick={onRefreshApps}
              style={{ height: 38, padding: '0 12px', fontSize: 12.5 }}
            >
              <RefreshCw size={14} />
              <span>{scanningApps ? tr('scanning') : v3('refreshApps')}</span>
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {CATEGORIES.map((cat) => {
              const selected = catFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  className={`parry-btn ${selected ? 'parry-btn-tonal' : ''}`}
                  style={{ height: 28, padding: '0 10px', fontSize: 12 }}
                  onClick={() => setCatFilter(cat)}
                >
                  {categoryLabel(cat)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Expressive 1-Tap Visual App List (Zero Manual ID Typing) */}
        <div
          style={{
            maxHeight: 360,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            paddingRight: 2,
          }}
        >
          {filteredApps.length === 0 ? (
            <div
              style={{
                padding: 20,
                borderRadius: 14,
                border: '1px dashed var(--hairline-strong)',
                color: 'var(--ink-2)',
                fontSize: 13,
                textAlign: 'center',
              }}
            >
              {v3('noAppsMatch')}
            </div>
          ) : (
            filteredApps.map((app) => {
              const key = app.exeName.trim().toLowerCase();
              const isBlocked = blockedSet.has(key);
              const isPinnedSafe = alwaysAllowedSet.has(key);

              return (
                <div
                  key={app.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 12,
                    backgroundColor: isBlocked ? 'var(--accent-tonal)' : 'var(--s-low)',
                    border: `1px solid ${isBlocked ? 'var(--accent-border)' : 'var(--hairline)'}`,
                    transition: 'background-color 160ms var(--ease-effect), border-color 160ms var(--ease-effect)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                    <AppIconTile name={app.name} iconDataUrl={app.iconDataUrl} size={32} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span
                          style={{
                            fontWeight: 600,
                            fontSize: 13.5,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {app.name}
                        </span>
                        {app.isRunning && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: 11,
                              color: 'var(--status-active)',
                              flexShrink: 0,
                            }}
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: 9999,
                                backgroundColor: 'var(--status-active)',
                              }}
                            />
                            {v3('openNowLabel')}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                        {categoryLabel(app.category)}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      className={`parry-btn ${isPinnedSafe ? 'parry-badge-active' : ''}`}
                      style={{ height: 26, padding: '0 8px', fontSize: 11 }}
                      onClick={() => handleToggleAlwaysAllowed(app)}
                      title={v3('alwaysAllowedSub')}
                    >
                      {isPinnedSafe ? v3('pinnedSafeApp') : v3('pinSafeApp')}
                    </button>

                    <motion.button
                      whileTap={{ scale: 0.94 }}
                      type="button"
                      role="switch"
                      aria-checked={isBlocked}
                      aria-label={`${v3('shieldAction')} ${app.name}`}
                      data-checked={isBlocked}
                      className="parry-switch"
                      onClick={() => handleToggleApp(app)}
                    >
                      <span className="parry-switch-thumb" />
                    </motion.button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Right 5 Cols: Browser Title Keywords, Recurring Schedules & Always Allowed Safety */}
      <aside
        className="col-span-5"
        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        {/* Website / Browser Tab Title Filters */}
        <section className="parry-surface-low" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 14.5 }}>
            <Globe size={16} />
            <span>{v3('titleKeywordsTitle')}</span>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-2)' }}>{v3('titleKeywordsSub')}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              data-no-track="true"
              className="parry-input"
              placeholder={v3('addKeywordPlaceholder')}
              value={keywordInput}
              onChange={(e) => setKeywordInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddKeyword(keywordInput);
                }
              }}
              style={{ height: 34 }}
            />
            <button
              type="button"
              className="parry-btn parry-btn-tonal"
              style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
              onClick={() => handleAddKeyword(keywordInput)}
            >
              {v3('addBtn')}
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {(active?.blockedTitleKeywords ?? []).map((kw) => (
              <span key={kw} className="parry-badge parry-badge-accent" style={{ gap: 6 }}>
                <span>{kw}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveKeyword(kw)}
                  aria-label={`Remove ${kw}`}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'inherit',
                    cursor: 'pointer',
                    padding: 0,
                    fontWeight: 700,
                    lineHeight: 1,
                  }}
                >
                  ×
                </button>
              </span>
            ))}
            {['reddit', 'twitch', 'instagram'].map(
              (preset) =>
                !(active?.blockedTitleKeywords ?? []).includes(preset) && (
                  <button
                    key={preset}
                    type="button"
                    className="parry-btn"
                    style={{ height: 24, padding: '0 9px', fontSize: 11.5 }}
                    onClick={() => handleAddKeyword(preset)}
                  >
                    + {preset}
                  </button>
                ),
            )}
          </div>
        </section>

        {/* Recurring Schedules */}
        <section className="parry-surface-low" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 14.5 }}>
            <Calendar size={16} />
            <span>{tr('schedulesTitle')}</span>
          </div>
          <form onSubmit={handleCreateSchedule} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              type="text"
              data-no-track="true"
              className="parry-input"
              placeholder={tr('scheduleLabel')}
              value={schLabel}
              onChange={(e) => setSchLabel(e.target.value)}
              style={{ height: 34 }}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--ink-2)', marginBottom: 4 }}>{tr('startTime')}</div>
                <input
                  type="time"
                  data-no-track="true"
                  className="parry-input tabular"
                  value={schStart}
                  onChange={(e) => setSchStart(e.target.value)}
                  style={{ height: 34 }}
                />
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--ink-2)', marginBottom: 4 }}>{v3('endTimeLabel')}</div>
                <input
                  type="time"
                  data-no-track="true"
                  className="parry-input tabular"
                  value={schEnd}
                  onChange={(e) => setSchEnd(e.target.value)}
                  style={{ height: 34 }}
                />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {dayNames.map((name, idx) => {
                const picked = schDays.includes(idx);
                return (
                  <button
                    key={`${idx}-${name}`}
                    type="button"
                    className={`parry-btn ${picked ? 'parry-btn-tonal' : ''}`}
                    style={{ height: 28, padding: '0 8px', fontSize: 11.5 }}
                    onClick={() => toggleDay(idx)}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
            <button type="submit" className="parry-btn parry-btn-primary" style={{ height: 34 }}>
              <Plus size={14} />
              <span>{tr('createSchedule')}</span>
            </button>
          </form>

          {schedules.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
              {schedules.map((sch) => (
                <div
                  key={sch.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 10,
                    backgroundColor: 'var(--s)',
                    border: '1px solid var(--hairline)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>{sch.label}</div>
                    <div className="tabular" style={{ fontSize: 11, color: 'var(--ink-2)' }}>
                      {sch.startTime} · {formatLocaleNumber(locale, sch.durationMin, 0)}
                      {dx('minUnit')} · {sch.days.map((d) => dayNames[d] ?? '').join(' ')}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={sch.enabled}
                      data-checked={sch.enabled}
                      className="parry-switch"
                      onClick={() =>
                        onSaveSchedules(
                          schedules.map((s) => (s.id === sch.id ? { ...s, enabled: !s.enabled } : s)),
                        )
                      }
                    >
                      <span className="parry-switch-thumb" />
                    </button>
                    <button
                      type="button"
                      className="parry-btn parry-btn-ghost"
                      style={{ width: 28, height: 28, padding: 0, color: 'var(--status-danger)' }}
                      onClick={() => onSaveSchedules(schedules.filter((s) => s.id !== sch.id))}
                      aria-label={dx('deleteScheduleLabel')}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Always Allowed Safety Card */}
        <section className="parry-surface-low" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 14.5 }}>
            <Lock size={15} />
            <span>{v3('alwaysAllowedTitle')}</span>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
            {v3('alwaysAllowedSub')}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {ESSENTIAL_ALWAYS_ALLOWED_INFO.map((item) => (
              <span key={item.id} className="parry-badge parry-badge-active" style={{ height: 24, fontSize: 11.5 }}>
                {item.name} · {v3('essentialLocked')}
              </span>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}
