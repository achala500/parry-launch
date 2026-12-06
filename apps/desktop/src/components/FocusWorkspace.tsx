import { useMemo, useState } from 'react';
import {
  IconAlert,
  IconExternal,
  IconLock,
  IconPause,
  IconPlay,
  IconStop,
  formatLocaleNumber,
  type EnforcementPolicy,
  type Locale,
  type SessionBlueprint,
  type SessionDifficulty,
  type TranslateFn,
} from '@parry/shared';
import { createDesktopExtraTranslator } from '../desktopI18n';
import { parseSessionIntent } from '../store';
import { InterventionScreen } from './InterventionScreen';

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
  interventionTarget: string | null;
}

interface FocusWorkspaceProps {
  policies: EnforcementPolicy[];
  activeSession: ActiveSessionState | null;
  locale: Locale;
  t: TranslateFn;
  onStartSession: (blueprint: SessionBlueprint) => void;
  onTogglePause: () => void;
  onTakeBreak: (minutes: number) => void;
  onEndSession: (completed: boolean) => void;
  onDetachCapsule: () => void;
  onTriggerIntervention: (targetProcess: string) => void;
  onResolveIntervention: (action: 'return' | 'break', breakMin?: number) => void;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function FocusOrb({
  progress,
  active,
  difficulty,
  clockText,
  subtitle,
}: {
  progress: number;
  active: boolean;
  difficulty: SessionDifficulty;
  clockText: string;
  subtitle: string;
}) {
  const radius = 112;
  const circ = 2 * Math.PI * radius;
  const offset = circ * (1 - Math.min(1, Math.max(0, progress)));

  const glowColor =
    difficulty === 'deep_focus'
      ? 'var(--status-active)'
      : difficulty === 'timeout'
        ? 'var(--accent)'
        : 'var(--ink-2)';

  return (
    <div style={{ position: 'relative', width: 272, height: 272, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {/* Machined Obsidian Glass Lens */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          width: 214,
          height: 214,
          borderRadius: 9999,
          overflow: 'hidden',
          backgroundColor: '#090a0d',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          boxShadow: 'inset 0 0 28px rgba(0, 0, 0, 0.72)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: glowColor,
            opacity: active ? 0.28 : 0.14,
            maskImage:
              'radial-gradient(circle at 42% 38%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.18) 56%, rgba(0,0,0,0) 82%)',
            WebkitMaskImage:
              'radial-gradient(circle at 42% 38%, rgba(0,0,0,1) 0%, rgba(0,0,0,0.18) 56%, rgba(0,0,0,0) 82%)',
            transition: 'opacity 320ms var(--ease-effect)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at 50% 48%, rgba(9, 10, 13, 0.45) 0%, rgba(9, 10, 13, 0.18) 58%, rgba(9, 10, 13, 0.78) 100%)',
          }}
        />
      </div>

      {/* Layered GPU-composited Focus Orb Ring */}
      <svg
        width="272"
        height="272"
        viewBox="0 0 272 272"
        className={active ? 'parry-orb-active' : undefined}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        <defs>
          <radialGradient id="parryOrbCore" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor={glowColor} stopOpacity={active ? '0.24' : '0.12'} />
            <stop offset="68%" stopColor="var(--s)" stopOpacity="0.04" />
            <stop offset="100%" stopColor="var(--canvas)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="parryOrbRing" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="55%" stopColor={glowColor} />
            <stop offset="100%" stopColor="var(--ink)" stopOpacity="0.65" />
          </linearGradient>
        </defs>
        <circle cx="136" cy="136" r="126" fill="url(#parryOrbCore)" />
        <polygon
          points="136,36 222,86 222,186 136,236 50,186 50,86"
          fill="none"
          stroke="rgba(255, 255, 255, 0.1)"
          strokeWidth="1"
        />
        <circle cx="136" cy="136" r={radius} fill="none" stroke="var(--s-high)" strokeWidth="8" />
        <circle
          cx="136"
          cy="136"
          r={radius}
          fill="none"
          stroke="url(#parryOrbRing)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform="rotate(-90 136 136)"
          style={{ transition: 'stroke-dashoffset 280ms var(--spring-fluid)' }}
        />
      </svg>

      <div style={{ position: 'relative', zIndex: 1, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span
          className="tabular display-tight"
          style={{
            fontSize: 48,
            fontWeight: 700,
            lineHeight: 1.05,
            color: '#f5f7fa',
            textShadow: '0 2px 14px rgba(9, 10, 13, 0.85)',
          }}
        >
          {clockText}
        </span>
        <span
          style={{
            fontSize: 13,
            color: 'rgba(245, 247, 250, 0.78)',
            maxWidth: 180,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            textShadow: '0 1px 10px rgba(9, 10, 13, 0.85)',
          }}
        >
          {subtitle}
        </span>
      </div>
    </div>
  );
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
  const [intentText, setIntentText] = useState('');
  const [blueprint, setBlueprint] = useState<SessionBlueprint>(() =>
    parseSessionIntent('', policies, t('focusPlanningTitle')),
  );

  // Calm pause screen
  if (activeSession && activeSession.interventionTarget) {
    const elapsedPct =
      activeSession.totalSec > 0
        ? ((activeSession.totalSec - activeSession.remainingSec) / activeSession.totalSec) * 100
        : 0;
    return (
      <InterventionScreen
        targetProcess={activeSession.interventionTarget}
        difficulty={activeSession.difficulty}
        elapsedPct={elapsedPct}
        nextCooldownMin={activeSession.nextCooldownMin}
        locale={locale}
        t={t}
        onReturnToFocus={() => onResolveIntervention('return')}
        onTakeBreak={(min) => onResolveIntervention('break', min)}
      />
    );
  }

  // Active Focus Centerpiece
  if (activeSession) {
    const progress =
      activeSession.totalSec > 0
        ? (activeSession.totalSec - activeSession.remainingSec) / activeSession.totalSec
        : 0;

    return (
      <div
        className="parry-surface parry-enter"
        style={{
          padding: '36px 32px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 28,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="parry-badge parry-badge-active">
            <span style={{ width: 7, height: 7, borderRadius: 9999, backgroundColor: 'var(--status-active)' }} />
            {t('activeFocusLabel')}
          </span>
          <span className="parry-badge">{activeSession.policy.name}</span>
          <span className="parry-badge tabular">
            {formatLocaleNumber(locale, activeSession.interceptionsBlocked, 0)} {t('interceptionsCount')}
          </span>
        </div>

        <FocusOrb
          progress={progress}
          active={!activeSession.paused}
          difficulty={activeSession.difficulty}
          clockText={formatClock(activeSession.remainingSec)}
          subtitle={activeSession.title}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          {activeSession.difficulty === 'standard' && (
            <>
              <button type="button" className="parry-btn parry-btn-lg" onClick={onTogglePause}>
                {activeSession.paused ? <IconPlay size={16} /> : <IconPause size={16} />}
                {activeSession.paused ? t('resumeSession') : t('pauseSession')}
              </button>
              <button type="button" className="parry-btn parry-btn-lg" onClick={() => onTakeBreak(5)}>
                {t('takeBreak5m')}
              </button>
            </>
          )}

          {activeSession.difficulty === 'timeout' && (
            <button
              type="button"
              className="parry-btn parry-btn-lg"
              onClick={() =>
                onTriggerIntervention(activeSession.policy.blockedProcesses[0] || t('takeBreak5m'))
              }
            >
              <IconPause size={16} />
              {t('pauseSession')}
            </button>
          )}

          <button
            type="button"
            className="parry-btn parry-btn-primary parry-btn-lg"
            data-track-id="focus-detach-capsule"
            onClick={onDetachCapsule}
          >
            <IconExternal size={16} />
            {t('detachCapsule')}
          </button>

          <button
            type="button"
            className="parry-btn parry-btn-ghost parry-btn-lg"
            data-track-id="focus-preview-intervention"
            onClick={() =>
              onTriggerIntervention(activeSession.policy.blockedProcesses[0] || 'Discord.exe')
            }
          >
            <IconAlert size={16} />
            {t('testIntervention')}
          </button>

          {activeSession.difficulty !== 'deep_focus' ? (
            <button
              type="button"
              className="parry-btn parry-btn-danger parry-btn-lg"
              data-track-id="focus-end-session"
              onClick={() => onEndSession(false)}
            >
              <IconStop size={16} />
              {t('endSession')}
            </button>
          ) : (
            <span className="parry-badge parry-badge-accent" style={{ height: 44, padding: '0 16px' }}>
              <IconLock size={14} />
              {t('difficultyDeepFocus')}
            </span>
          )}
        </div>
      </div>
    );
  }

  // Planning Mode
  const tiers: Array<{ id: SessionDifficulty; title: string; desc: string }> = [
    { id: 'standard', title: t('difficultyStandard'), desc: t('difficultyStandardDesc') },
    { id: 'timeout', title: t('difficultyTimeout'), desc: t('difficultyTimeoutDesc') },
    { id: 'deep_focus', title: t('difficultyDeepFocus'), desc: t('difficultyDeepFocusDesc') },
  ];

  const resolvedTitle = intentText.trim() ? blueprint.title : t('focusPlanningTitle');

  return (
    <div className="parry-grid-12 parry-enter">
      {/* Left 7 cols: Living Focus Orb + Intent Bar */}
      <section
        className="parry-surface col-span-7"
        style={{
          padding: 32,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 24,
        }}
      >
        <FocusOrb
          progress={0.25}
          active={false}
          difficulty={blueprint.difficulty}
          clockText={`${String(blueprint.plannedMinutes).padStart(2, '0')}:00`}
          subtitle={resolvedTitle}
        />

        <div style={{ width: '100%', maxWidth: 480, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            type="text"
            data-no-track="true"
            className="parry-input"
            value={intentText}
            onChange={(e) => {
              setIntentText(e.target.value);
              setBlueprint(parseSessionIntent(e.target.value, policies, t('focusPlanningTitle')));
            }}
            placeholder={t('focusComposerPlaceholder')}
            aria-label={t('focusComposerLabel')}
          />

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 6 }}>
              {[25, 50, 90, 120].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`parry-btn tabular ${blueprint.plannedMinutes === m ? 'parry-btn-tonal' : ''}`}
                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                  onClick={() => setBlueprint({ ...blueprint, plannedMinutes: m })}
                >
                  {formatLocaleNumber(locale, m, 0)}
                  {dx('minUnit')}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="parry-btn parry-btn-primary parry-btn-lg"
              data-track-id="focus-start-session"
              onClick={() => onStartSession({ ...blueprint, title: resolvedTitle })}
            >
              <IconPlay size={16} />
              {t('startSession')}
            </button>
          </div>
        </div>
      </section>

      {/* Right 5 cols: 3 Session Mode Tiers + Rule Selector */}
      <aside
        className="parry-surface-low col-span-5"
        style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-2)' }}>
          {t('difficultyLabel')}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {tiers.map((tier) => {
            const selected = blueprint.difficulty === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                data-track-id={`difficulty-tier-${tier.id}`}
                onClick={() => setBlueprint({ ...blueprint, difficulty: tier.id })}
                style={{
                  textAlign: 'left',
                  padding: 14,
                  borderRadius: 14,
                  border: `1px solid ${selected ? 'var(--accent)' : 'var(--hairline)'}`,
                  backgroundColor: selected ? 'var(--accent-tonal)' : 'var(--s)',
                  color: 'var(--ink)',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-sans)',
                  transition: 'border-color 160ms var(--ease-effect), background-color 160ms var(--ease-effect)',
                }}
              >
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{tier.title}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.45 }}>
                  {tier.desc}
                </div>
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 'auto', paddingTop: 12, borderTop: '1px solid var(--hairline)' }}>
          <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
            {t('policyLabel')}
          </label>
          <select
            data-no-track="true"
            className="parry-select"
            value={blueprint.policyId}
            onChange={(e) => {
              const p = policies.find((item) => item.id === e.target.value);
              if (p) {
                setBlueprint({
                  ...blueprint,
                  policyId: p.id,
                  difficulty: p.difficulty,
                  targetProcesses: p.blockedProcesses,
                });
              }
            }}
          >
            {policies.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </aside>
    </div>
  );
}
