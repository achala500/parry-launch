import { useEffect, useMemo, useState } from 'react';
import {
  IconArrowRight,
  IconClose,
  IconRefresh,
  createTranslator,
  detectBrowserLocale,
  type PlanTier,
  type TranslateFn,
} from '@parry/shared';
import type { MemberRecord } from './screening';

export type StudioSection =
  | 'overview'
  | 'people'
  | 'behavior'
  | 'releases'
  | 'inbox'
  | 'controls'
  | 'data';

interface CommandPaletteProps {
  open: boolean;
  members: MemberRecord[];
  t?: TranslateFn;
  onClose: () => void;
  onJumpSection: (sec: StudioSection) => void;
  onSelectMember: (m: MemberRecord) => void;
  onRefresh: () => void;
}

function formatPlanBadge(plan: PlanTier, tr: TranslateFn): string {
  switch (plan) {
    case 'pro_monthly':
      return tr('planProMonthly');
    case 'pro_yearly':
      return tr('planProYearly');
    case 'lifetime_vip':
      return tr('planLifetime');
    default:
      return tr('planFree');
  }
}

export function CommandPalette({
  open,
  members,
  t,
  onClose,
  onJumpSection,
  onSelectMember,
  onRefresh,
}: CommandPaletteProps) {
  const tr = useMemo(() => t ?? createTranslator(detectBrowserLocale()), [t]);
  const [queryText, setQueryText] = useState('');

  useEffect(() => {
    if (!open) return;
    setQueryText('');
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const sections = useMemo<Array<{ id: StudioSection; label: string; hint: string }>>(
    () => [
      { id: 'overview', label: tr('adminOverview'), hint: 'Product health summary & update status' },
      { id: 'people', label: tr('adminPeople'), hint: 'People & Health, plans & account checks' },
      { id: 'behavior', label: tr('adminBehavior'), hint: 'Usage insights, page activity map & steps' },
      { id: 'releases', label: tr('adminReleases'), hint: 'Release notes, update feed & VIP invites' },
      { id: 'inbox', label: tr('adminInbox'), hint: 'Support messages, focus summaries & replies' },
      { id: 'controls', label: tr('adminControls'), hint: 'Site banner, sign-ups, pricing & maintenance' },
      { id: 'data', label: tr('adminDatabase'), hint: 'Saved records & Activity Log' },
    ],
    [tr],
  );

  if (!open) return null;

  const q = queryText.trim().toLowerCase();
  const matchedSections = sections.filter(
    (s) => !q || s.label.toLowerCase().includes(q) || s.hint.toLowerCase().includes(q),
  );
  const matchedMembers = q
    ? members
        .filter(
          (m) =>
            m.email.toLowerCase().includes(q) ||
            m.displayName.toLowerCase().includes(q) ||
            m.handle.toLowerCase().includes(q) ||
            m.uid.toLowerCase().includes(q),
        )
        .slice(0, 5)
    : [];

  return (
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 96,
        backgroundColor: 'rgba(9, 10, 13, 0.74)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '8vh 14px',
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('adminTitle')}
        className="parry-surface parry-enter"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 540,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          boxShadow: '0 24px 54px rgba(0, 0, 0, 0.48)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <input
            type="text"
            autoFocus
            data-no-track="true"
            className="parry-input"
            placeholder="Jump to a section or search a member..."
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            style={{ minWidth: 0 }}
          />
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            style={{ width: 36, height: 36, padding: 0, flexShrink: 0 }}
            onClick={onClose}
            aria-label={tr('closeLabel')}
          >
            <IconClose size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: '60vh', overflowY: 'auto' }}>
          {matchedMembers.length > 0 && (
            <>
              <div style={{ fontSize: 11, color: 'var(--ink-2)', padding: '4px 8px' }}>{tr('adminPeople')}</div>
              {matchedMembers.map((m) => (
                <button
                  key={m.uid}
                  type="button"
                  className="parry-btn parry-btn-ghost"
                  style={{
                    justifyContent: 'space-between',
                    width: '100%',
                    height: 'auto',
                    minHeight: 40,
                    padding: '8px 10px',
                    flexWrap: 'wrap',
                    gap: 8,
                    textAlign: 'left',
                  }}
                  onClick={() => {
                    onSelectMember(m);
                    onClose();
                  }}
                >
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {m.displayName || m.email} {m.handle ? `(@${m.handle})` : ''}
                  </span>
                  <span className="parry-badge parry-badge-accent">{formatPlanBadge(m.plan, tr)}</span>
                </button>
              ))}
            </>
          )}

          <div style={{ fontSize: 11, color: 'var(--ink-2)', padding: '4px 8px' }}>Sections</div>
          {matchedSections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              className="parry-btn parry-btn-ghost"
              style={{
                justifyContent: 'space-between',
                width: '100%',
                height: 'auto',
                minHeight: 40,
                padding: '8px 10px',
                flexWrap: 'wrap',
                gap: '4px 10px',
                textAlign: 'left',
              }}
              onClick={() => {
                onJumpSection(sec.id);
                onClose();
              }}
            >
              <span style={{ fontWeight: 600, color: 'var(--ink)' }}>{sec.label}</span>
              <span
                style={{
                  fontSize: 11.5,
                  color: 'var(--ink-2)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  minWidth: 0,
                  whiteSpace: 'normal',
                }}
              >
                <span>{sec.hint}</span>
                <IconArrowRight size={13} />
              </span>
            </button>
          ))}

          <div style={{ fontSize: 11, color: 'var(--ink-2)', padding: '6px 8px 2px', borderTop: '1px solid var(--hairline)' }}>
            Quick Actions
          </div>
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            style={{
              justifyContent: 'space-between',
              width: '100%',
              height: 'auto',
              minHeight: 40,
              padding: '8px 10px',
            }}
            onClick={() => {
              onRefresh();
              onClose();
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <IconRefresh size={13} />
              <span>Refresh live records & update status</span>
            </span>
            <span className="tabular" style={{ fontSize: 11, color: 'var(--ink-2)' }}>Sync</span>
          </button>
        </div>
      </div>
    </div>
  );
}
