import { useEffect, useMemo, useState } from 'react';
import {
  IconAlert,
  IconCheck,
  IconClose,
  IconShield,
  createTranslator,
  detectBrowserLocale,
  mapFirebaseError,
  type PlanTier,
  type TranslateFn,
} from '@parry/shared';
import type { MemberRecord, MemberScreeningResult } from './screening';

interface MemberDrawerProps {
  member: MemberRecord | null;
  screening: MemberScreeningResult | null;
  t?: TranslateFn;
  onClose: () => void;
  onChangePlan: (uid: string, plan: PlanTier) => Promise<void>;
  onTogglePause: (uid: string, paused: boolean) => Promise<void>;
  onSaveNote: (uid: string, note: string) => Promise<void>;
}

export function MemberDrawer({
  member,
  screening,
  t,
  onClose,
  onChangePlan,
  onTogglePause,
  onSaveNote,
}: MemberDrawerProps) {
  const tr = useMemo(() => t ?? createTranslator(detectBrowserLocale()), [t]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const planOptions = useMemo<Array<{ id: PlanTier; label: string }>>(
    () => [
      { id: 'free', label: tr('planFree') },
      { id: 'pro_monthly', label: tr('planProMonthly') },
      { id: 'pro_yearly', label: tr('planProYearly') },
      { id: 'lifetime_vip', label: tr('planLifetime') },
    ],
    [tr],
  );

  useEffect(() => {
    setNote(member?.founderNote ?? '');
    setSavedMsg(null);
    setErrorMsg(null);
  }, [member]);

  useEffect(() => {
    if (!member) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [member, onClose]);

  if (!member || !screening) return null;

  const currentPlanLabel =
    planOptions.find((p) => p.id === member.plan)?.label ?? tr('planFree');

  const trustBadgeClass =
    screening.trustStatus === 'Quiet'
      ? 'parry-badge-active'
      : screening.trustStatus === 'Watch'
        ? 'parry-badge-warn'
        : 'parry-badge-danger';

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setBusy(true);
    setSavedMsg(null);
    setErrorMsg(null);
    try {
      await fn();
      setSavedMsg(successText);
    } catch (err) {
      setErrorMsg(mapFirebaseError(err, tr).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="presentation"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 92,
        backgroundColor: 'rgba(9, 10, 13, 0.74)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={member.displayName || member.email}
        className="parry-surface parry-enter"
        style={{
          width: '100%',
          maxWidth: 480,
          height: '100%',
          borderRadius: 0,
          borderRight: 'none',
          borderTop: 'none',
          borderBottom: 'none',
          padding: 'clamp(18px, 4vw, 28px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span style={{ fontWeight: 600, fontSize: 15 }}>Member Profile</span>
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            style={{ width: 34, height: 34, padding: 0 }}
            onClick={onClose}
            aria-label={tr('closeLabel')}
          >
            <IconClose size={15} />
          </button>
        </div>

        {/* Identity Card */}
        <div
          className="parry-surface-low"
          style={{ padding: 16, borderRadius: 16, display: 'flex', gap: 14, alignItems: 'center' }}
        >
          {member.photoURL ? (
            <img
              src={member.photoURL}
              alt=""
              style={{ width: 50, height: 50, borderRadius: 9999, objectFit: 'cover', flexShrink: 0 }}
            />
          ) : (
            <div
              style={{
                width: 50,
                height: 50,
                borderRadius: 9999,
                backgroundColor: 'var(--accent-tonal)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 18,
                flexShrink: 0,
              }}
            >
              {(member.displayName || member.email || 'M').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontWeight: 600,
                fontSize: 15,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {member.displayName || member.email}
            </div>
            <div
              style={{
                fontSize: 12.5,
                color: 'var(--ink-2)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {member.handle ? `@${member.handle} · ` : ''}
              {member.email}
            </div>
            {member.bio && (
              <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 4, overflowWrap: 'anywhere' }}>
                {member.bio}
              </div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              <span className="parry-badge parry-badge-accent">{currentPlanLabel}</span>
              <span className={`parry-badge ${trustBadgeClass}`}>{screening.trustStatus}</span>
              <span className="parry-badge">{screening.engagementTier}</span>
            </div>
          </div>
        </div>

        {/* Account Health Breakdown */}
        <div
          className="parry-surface-low"
          style={{ padding: 16, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13.5 }}>
              <IconShield size={15} />
              <span>Account Health</span>
            </span>
            <span className={`parry-badge ${trustBadgeClass}`}>{screening.healthLabel}</span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={screening.healthScore}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Account health"
            style={{ height: 8, borderRadius: 9999, backgroundColor: 'var(--s-high)', overflow: 'hidden' }}
          >
            <div
              style={{
                height: '100%',
                width: `${screening.healthScore}%`,
                backgroundColor:
                  screening.healthScore >= 75
                    ? 'var(--status-active)'
                    : screening.healthScore >= 45
                      ? 'var(--status-warn)'
                      : 'var(--status-danger)',
                transition: 'width 260ms var(--spring-fluid)',
              }}
            />
          </div>

          {screening.flags.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--status-active)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <IconCheck size={14} />
              <span>Everything looks calm and healthy.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {screening.flags.map((flag) => (
                <div
                  key={flag}
                  style={{ fontSize: 12.5, color: 'var(--status-warn)', display: 'flex', alignItems: 'flex-start', gap: 6 }}
                >
                  <span style={{ flexShrink: 0, marginTop: 2 }}>
                    <IconAlert size={14} />
                  </span>
                  <span>{flag}</span>
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: 8,
              paddingTop: 8,
              borderTop: '1px solid var(--hairline)',
              fontSize: 12,
            }}
          >
            <div>
              <span style={{ color: 'var(--ink-2)' }}>Device / Language: </span>
              <span className="tabular">
                {screening.os} · {screening.locale}
              </span>
            </div>
            <div>
              <span style={{ color: 'var(--ink-2)' }}>Region: </span>
              <span className="tabular">{screening.region}</span>
            </div>
            <div>
              <span style={{ color: 'var(--ink-2)' }}>Latest step: </span>
              <span>{screening.highestFunnel}</span>
            </div>
            <div>
              <span style={{ color: 'var(--ink-2)' }}>{tr('cloudSync')}: </span>
              <span>{member.syncEnabled ? 'Active' : tr('localMode')}</span>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div
            className="parry-surface-low"
            style={{
              padding: 12,
              borderRadius: 12,
              borderColor: 'var(--status-danger)',
              color: 'var(--status-danger)',
              fontSize: 12.5,
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* 1-Click Plan & Account Access Controls */}
        <div
          className="parry-surface-low"
          style={{ padding: 16, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div style={{ fontWeight: 600, fontSize: 13.5 }}>{tr('planLabel')} & Access</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            {planOptions.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={busy}
                className={`parry-btn ${member.plan === p.id ? 'parry-btn-primary' : ''}`}
                style={{ height: 36 }}
                onClick={() => void runAction(() => onChangePlan(member.uid, p.id), `Plan updated to ${p.label}.`)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              paddingTop: 8,
              borderTop: '1px solid var(--hairline)',
            }}
          >
            <div style={{ minWidth: 0, flex: '1 1 180px' }}>
              <div style={{ fontSize: 13, fontWeight: 500 }}>Account Access</div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                {member.paused ? 'Paused — cloud sync temporarily suspended' : 'Active — normal access enabled'}
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              className={`parry-btn ${member.paused ? 'parry-btn-tonal' : 'parry-btn-danger'}`}
              style={{ height: 34 }}
              onClick={() =>
                void runAction(
                  () => onTogglePause(member.uid, !member.paused),
                  member.paused ? 'Account restored.' : 'Account paused.',
                )
              }
            >
              {member.paused ? 'Restore' : 'Pause'}
            </button>
          </div>
        </div>

        {/* Private Founder Note */}
        <div
          className="parry-surface-low"
          style={{ padding: 16, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ fontWeight: 600, fontSize: 13.5 }}>Private Founder Note</div>
          <textarea
            data-no-track="true"
            className="parry-textarea"
            placeholder="Internal notes visible only inside Founder Studio..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ minHeight: 74 }}
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--status-active)' }}>{savedMsg || ''}</span>
            <button
              type="button"
              disabled={busy}
              className="parry-btn parry-btn-tonal"
              style={{ height: 34 }}
              onClick={() => void runAction(() => onSaveNote(member.uid, note.trim()), 'Note saved.')}
            >
              Save note
            </button>
          </div>
        </div>

        {/* Usage Diagnostics Summary */}
        <div
          className="parry-surface-low"
          style={{ padding: 16, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 600, fontSize: 13.5 }}>Usage Diagnostics (Opted-in)</span>
            <span className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
              {screening.totalEvents} recorded
            </span>
          </div>
          {screening.recentEvents.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
              No opted-in usage activity recorded for this member.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {screening.recentEvents.map((ev, i) => {
                const timeText =
                  Number.isFinite(ev.ts) && ev.ts > 0
                    ? new Date(ev.ts).toISOString().slice(11, 19)
                    : '—';
                return (
                  <div
                    key={i}
                    className="tabular"
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 10px',
                      borderRadius: 10,
                      backgroundColor: 'var(--s)',
                      fontSize: 11.5,
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
                      <strong>{ev.kindLabel}</strong> · {ev.route} · {ev.detail}
                    </span>
                    <span style={{ color: 'var(--ink-2)', flexShrink: 0 }}>{timeText}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
