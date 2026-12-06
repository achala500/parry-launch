import { useEffect, useState } from 'react';
import { IconAlert, IconCheck, IconClose, IconShield, type PlanTier } from '@parry/shared';
import type { MemberRecord, MemberScreeningResult } from './screening';

const PLAN_OPTIONS: Array<{ id: PlanTier; label: string }> = [
  { id: 'free', label: 'Free' },
  { id: 'pro_monthly', label: 'Pro Monthly' },
  { id: 'pro_yearly', label: 'Pro Yearly' },
  { id: 'lifetime_vip', label: 'Lifetime VIP' },
];

interface MemberDrawerProps {
  member: MemberRecord | null;
  screening: MemberScreeningResult | null;
  onClose: () => void;
  onChangePlan: (uid: string, plan: PlanTier) => Promise<void>;
  onTogglePause: (uid: string, paused: boolean) => Promise<void>;
  onSaveNote: (uid: string, note: string) => Promise<void>;
}

export function MemberDrawer({
  member,
  screening,
  onClose,
  onChangePlan,
  onTogglePause,
  onSaveNote,
}: MemberDrawerProps) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setNote(member?.founderNote ?? '');
    setSavedMsg(null);
  }, [member]);

  if (!member || !screening) return null;

  const trustBadgeClass =
    screening.trustStatus === 'Clear'
      ? 'parry-badge-active'
      : screening.trustStatus === 'Watch'
        ? 'parry-badge-warn'
        : 'parry-badge-danger';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 92,
        backgroundColor: 'rgba(9, 10, 13, 0.72)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={onClose}
    >
      <aside
        className="parry-surface parry-enter"
        style={{
          width: '100%',
          maxWidth: 480,
          height: '100%',
          borderRadius: 0,
          borderRight: 'none',
          borderTop: 'none',
          borderBottom: 'none',
          padding: 28,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontWeight: 600, fontSize: 15 }}>Member Profile</span>
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            style={{ width: 32, height: 32, padding: 0 }}
            onClick={onClose}
            aria-label="Close drawer"
          >
            <IconClose size={15} />
          </button>
        </div>

        {/* Identity Card */}
        <div className="parry-surface-low" style={{ padding: 18, borderRadius: 16, display: 'flex', gap: 14, alignItems: 'center' }}>
          {member.photoURL ? (
            <img src={member.photoURL} alt="" style={{ width: 52, height: 52, borderRadius: 9999, objectFit: 'cover' }} />
          ) : (
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 9999,
                backgroundColor: 'var(--accent-tonal)',
                color: 'var(--accent)',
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
            <div style={{ fontWeight: 600, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {member.displayName || member.email}
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {member.handle ? `@${member.handle} · ` : ''}{member.email}
            </div>
            {member.bio && (
              <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 4 }}>{member.bio}</div>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              <span className="parry-badge parry-badge-accent">{member.plan}</span>
              <span className={`parry-badge ${trustBadgeClass}`}>{screening.trustStatus}</span>
              <span className="parry-badge">{screening.engagementTier}</span>
            </div>
          </div>
        </div>

        {/* Health & Screening Breakdown */}
        <div className="parry-surface-low" style={{ padding: 18, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13.5 }}>
              <IconShield size={15} />
              Health & Trust Screening
            </span>
            <span className="tabular" style={{ fontWeight: 700, fontSize: 16 }}>
              {screening.healthScore} / 100
            </span>
          </div>

          <div style={{ height: 8, borderRadius: 9999, backgroundColor: 'var(--s-high)', overflow: 'hidden' }}>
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
              <span>No unusual activity or friction signals detected.</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {screening.flags.map((flag) => (
                <div key={flag} style={{ fontSize: 12.5, color: 'var(--status-warn)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IconAlert size={14} />
                  <span>{flag}</span>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, paddingTop: 6, borderTop: '1px solid var(--hairline)', fontSize: 12 }}>
            <div><span style={{ color: 'var(--ink-2)' }}>OS / Locale:</span> <span className="tabular">{screening.os} · {screening.locale}</span></div>
            <div><span style={{ color: 'var(--ink-2)' }}>Region:</span> <span className="tabular">{screening.region}</span></div>
            <div><span style={{ color: 'var(--ink-2)' }}>Funnel stage:</span> <span className="tabular">{screening.highestFunnel}</span></div>
            <div><span style={{ color: 'var(--ink-2)' }}>Sync:</span> <span>{member.syncEnabled ? 'Active' : 'Local'}</span></div>
          </div>
        </div>

        {/* 1-Click Plan & Account Status Controls */}
        <div className="parry-surface-low" style={{ padding: 18, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontWeight: 600, fontSize: 13.5 }}>Plan & Access Control</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {PLAN_OPTIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={busy}
                className={`parry-btn ${member.plan === p.id ? 'parry-btn-primary' : ''}`}
                style={{ height: 36 }}
                onClick={async () => {
                  setBusy(true);
                  await onChangePlan(member.uid, p.id);
                  setSavedMsg(`Plan updated to ${p.label}.`);
                  setBusy(false);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--hairline)' }}>
            <div>
              <div style={{ fontSize: 13, fontWeight: 500 }}>Account Access</div>
              <div style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                {member.paused ? 'Paused — cloud access temporarily suspended' : 'Active — normal access enabled'}
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              className={`parry-btn ${member.paused ? 'parry-btn-tonal' : 'parry-btn-danger'}`}
              style={{ height: 34 }}
              onClick={async () => {
                setBusy(true);
                await onTogglePause(member.uid, !member.paused);
                setSavedMsg(member.paused ? 'Account restored.' : 'Account paused.');
                setBusy(false);
              }}
            >
              {member.paused ? 'Restore' : 'Pause'}
            </button>
          </div>
        </div>

        {/* Private Founder Note */}
        <div className="parry-surface-low" style={{ padding: 18, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontWeight: 600, fontSize: 13.5 }}>Private Founder Note</div>
          <textarea
            className="parry-textarea"
            placeholder="Internal notes visible only in Founder Studio..."
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ minHeight: 74 }}
          />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: 'var(--status-active)' }}>{savedMsg || ''}</span>
            <button
              type="button"
              disabled={busy}
              className="parry-btn parry-btn-tonal"
              style={{ height: 34 }}
              onClick={async () => {
                setBusy(true);
                await onSaveNote(member.uid, note.trim());
                setSavedMsg('Note saved.');
                setBusy(false);
              }}
            >
              Save note
            </button>
          </div>
        </div>

        {/* Consented Activity Timeline */}
        <div className="parry-surface-low" style={{ padding: 18, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 600, fontSize: 13.5 }}>Recent Consented Activity</span>
            <span className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>{screening.totalEvents} events</span>
          </div>
          {screening.recentEvents.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>No consented activity recorded for this member.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {screening.recentEvents.map((ev, i) => (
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
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <strong>{ev.type}</strong> · {ev.route} · {ev.detail}
                  </span>
                  <span style={{ color: 'var(--ink-2)', flexShrink: 0 }}>
                    {new Date(ev.ts).toISOString().slice(11, 19)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
