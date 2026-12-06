import { useEffect, useState } from 'react';
import { IconArrowRight, IconClose } from '@parry/shared';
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
  onClose: () => void;
  onJumpSection: (sec: StudioSection) => void;
  onSelectMember: (m: MemberRecord) => void;
  onRefresh: () => void;
}

const SECTION_COMMANDS: Array<{ id: StudioSection; label: string; hint: string }> = [
  { id: 'overview', label: 'Overview', hint: 'Health metrics & OTA status' },
  { id: 'people', label: 'People & Screening', hint: 'Member profiles, scores & plan controls' },
  { id: 'behavior', label: 'Behavior & Maps', hint: 'Click heatmaps, funnels & friction' },
  { id: 'releases', label: 'Releases & VIP', hint: 'Changelog publisher, OTA & VIP codes' },
  { id: 'inbox', label: 'Support Inbox', hint: 'Messages & team replies' },
  { id: 'controls', label: 'Platform Controls', hint: 'Live site banner, sign-ups & pricing switches' },
  { id: 'data', label: 'Data & Audit', hint: 'Firestore collections & activity log' },
];

export function CommandPalette({
  open,
  members,
  onClose,
  onJumpSection,
  onSelectMember,
  onRefresh,
}: CommandPaletteProps) {
  const [queryText, setQueryText] = useState('');

  useEffect(() => {
    if (open) setQueryText('');
  }, [open]);

  if (!open) return null;

  const q = queryText.trim().toLowerCase();
  const matchedSections = SECTION_COMMANDS.filter(
    (s) => !q || s.label.toLowerCase().includes(q) || s.hint.toLowerCase().includes(q),
  );
  const matchedMembers = q
    ? members
        .filter(
          (m) =>
            m.email.toLowerCase().includes(q) ||
            m.displayName.toLowerCase().includes(q) ||
            m.handle.toLowerCase().includes(q),
        )
        .slice(0, 5)
    : [];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 96,
        backgroundColor: 'rgba(9, 10, 13, 0.72)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '10vh 20px',
      }}
      onClick={onClose}
    >
      <div
        className="parry-surface parry-enter"
        style={{
          width: '100%',
          maxWidth: 540,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          boxShadow: '0 24px 54px rgba(0,0,0,0.48)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <input
            type="text"
            autoFocus
            data-no-track="true"
            className="parry-input"
            placeholder="Jump to a section, search a member, or run an action..."
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
          />
          <button type="button" className="parry-btn parry-btn-ghost" style={{ width: 34, height: 34, padding: 0 }} onClick={onClose} aria-label="Close command bar">
            <IconClose size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 360, overflowY: 'auto' }}>
          {matchedMembers.length > 0 && (
            <>
              <div style={{ fontSize: 11, color: 'var(--ink-2)', padding: '4px 8px' }}>Members</div>
              {matchedMembers.map((m) => (
                <button
                  key={m.uid}
                  type="button"
                  className="parry-btn parry-btn-ghost"
                  style={{ justifyContent: 'space-between', width: '100%' }}
                  onClick={() => {
                    onSelectMember(m);
                    onClose();
                  }}
                >
                  <span>{m.displayName || m.email} {m.handle ? `(@${m.handle})` : ''}</span>
                  <span className="parry-badge parry-badge-accent">{m.plan}</span>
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
              style={{ justifyContent: 'space-between', width: '100%' }}
              onClick={() => {
                onJumpSection(sec.id);
                onClose();
              }}
            >
              <span>{sec.label}</span>
              <span style={{ fontSize: 11.5, color: 'var(--ink-2)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {sec.hint}
                <IconArrowRight size={13} />
              </span>
            </button>
          ))}

          <div style={{ fontSize: 11, color: 'var(--ink-2)', padding: '6px 8px 2px', borderTop: '1px solid var(--hairline)' }}>Quick Actions</div>
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            style={{ justifyContent: 'space-between', width: '100%' }}
            onClick={() => {
              onRefresh();
              onClose();
            }}
          >
            <span>Refresh live Firestore data & OTA manifest</span>
            <span className="tabular" style={{ fontSize: 11, color: 'var(--ink-2)' }}>Sync</span>
          </button>
        </div>
      </div>
    </div>
  );
}
