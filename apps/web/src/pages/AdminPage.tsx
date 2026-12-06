import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  HOVER_LIFT,
  PAGE_VARIANTS,
  SPRING_DEFAULT,
  SPRING_FAST,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  TAP_PRESS,
  DEFAULT_RUNTIME_CONFIG,
  IconActivity,
  IconAlert,
  IconAlertCircle,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconCpu,
  IconDownload,
  IconLock,
  IconMessageSquare,
  IconPlus,
  IconRefresh,
  IconSettings,
  IconSliders,
  IconTelemetry,
  IconTrash,
  IconUser,
  addDoc,
  collection,
  createTranslator,
  deleteDoc,
  detectBrowserLocale,
  doc,
  getDoc,
  getDocs,
  getFirebaseDb,
  isFounderUser,
  limit,
  mapFirebaseError,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type AuditLogEntry,
  type ChangelogEntry,
  type FeedbackCategory,
  type FeedbackPlatform,
  type FeedbackPriority,
  type FeedbackTicket,
  type OtaManifest,
  type PlanTier,
  type SystemRuntimeConfig,
  type TelemetryBatch,
  type TranslateFn,
  type UpdateUrgency,
  type User,
  type VipLink,
} from '@parry/shared';
import { CommandPalette, type StudioSection } from '../admin/CommandPalette';
import {
  DatabaseManager,
  type DbCollectionName,
  type RawDocRecord,
} from '../admin/DatabaseManager';
import { MemberDrawer } from '../admin/MemberDrawer';
import {
  formatJourneyStep,
  screenMember,
  type MemberRecord,
  type TrustStatus,
} from '../admin/screening';

export interface AdminPageProps {
  user: User | null;
  isFounder?: boolean;
  onNotify?: (message: string, tone?: 'info' | 'success' | 'warn' | 'danger') => void;
  t?: TranslateFn;
}

const STUDIO_STYLES = `
.parry-admin-shell {
  display: grid;
  grid-template-columns: 228px minmax(0, 1fr);
  gap: 24px;
  align-items: start;
}
.parry-admin-rail {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  position: sticky;
  top: 84px;
}
.parry-admin-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.parry-admin-nav-btn {
  justify-content: space-between;
  height: 38px;
  padding: 0 12px;
  font-size: 13px;
  width: 100%;
}
.parry-admin-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
  gap: 14px;
}
.parry-admin-kpi-card {
  padding: 20px;
  border-radius: 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}
.parry-admin-stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
  gap: 10px;
}
.parry-admin-card {
  padding: 24px;
}
.parry-admin-release-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(125px, 1fr));
  gap: 8px;
}
.parry-admin-funnel-row {
  display: grid;
  grid-template-columns: minmax(105px, 138px) minmax(0, 1fr) 36px;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
}
@media (max-width: 960px) {
  .parry-admin-shell {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  .parry-admin-rail {
    position: static;
    padding: 14px;
  }
  .parry-admin-nav {
    flex-direction: row;
    flex-wrap: wrap;
    gap: 6px;
  }
  .parry-admin-nav-btn {
    width: auto;
    flex: 0 1 auto;
    height: 34px;
    padding: 0 11px;
    font-size: 12.5px;
  }
  .parry-admin-card {
    padding: 18px;
  }
}
@media (max-width: 480px) {
  .parry-admin-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .parry-admin-kpi-card {
    padding: 14px;
  }
  .parry-admin-card {
    padding: 16px;
  }
}
`;

function Sparkline({ points, color }: { points: number[]; color: string }) {
  const data = useMemo(
    () => (points.length > 1 ? points : [1, points[0] ?? 1]).map((v, i) => ({ idx: i, v })),
    [points],
  );
  return (
    <div style={{ width: 74, height: 30, flexShrink: 0 }} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
          <Area
            type="monotone"
            dataKey="v"
            stroke={color}
            strokeWidth={2}
            fill={color}
            fillOpacity={0.18}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function formatPlanName(plan: PlanTier, tr: TranslateFn): string {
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

function formatPlatformName(platform: FeedbackPlatform): string {
  switch (platform) {
    case 'windows_11':
      return 'Windows 11';
    case 'windows_10':
      return 'Windows 10';
    case 'browser_extension':
      return 'Browser Extension';
    case 'web_portal':
      return 'Web Account';
    default:
      return platform;
  }
}

function formatCategoryName(category: FeedbackCategory): string {
  switch (category) {
    case 'feature':
      return 'Feature idea';
    case 'bug':
      return 'Bug report';
    case 'billing':
      return 'Billing';
    case 'support':
      return 'General help';
    default:
      return category;
  }
}

function formatPriorityName(priority: FeedbackPriority | undefined, tr: TranslateFn): string {
  switch (priority) {
    case 'high':
      return tr('supportPriorityHigh');
    case 'low':
      return tr('supportPriorityLow');
    default:
      return tr('supportPriorityNormal');
  }
}

function formatStatusName(status: FeedbackTicket['status']): string {
  switch (status) {
    case 'in_review':
      return 'In review';
    case 'resolved':
      return 'Resolved';
    default:
      return 'Open';
  }
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 16)}`;
}

interface SupportTicketCardProps {
  ticket: FeedbackTicket;
  replyDraft: string;
  saving: boolean;
  tr: TranslateFn;
  onReplyChange: (value: string) => void;
  onSaveStatus: (status: FeedbackTicket['status']) => void;
}

function SupportTicketCard({
  ticket,
  replyDraft,
  saving,
  tr,
  onReplyChange,
  onSaveStatus,
}: SupportTicketCardProps) {
  const [statsOpen, setStatsOpen] = useState(false);
  const [diagOpen, setDiagOpen] = useState(false);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [copiedDiag, setCopiedDiag] = useState(false);

  const stats = ticket.userStats;
  const diag = ticket.diagnostics;
  const isDesktop = ticket.source === 'desktop';
  const hasStatsSection = Boolean(stats || isDesktop);
  const hasDiagSection = Boolean(diag || ticket.diagnosticsIncluded || isDesktop);

  const handleCopyDiag = async () => {
    const bundle = {
      ticketId: ticket.id ?? null,
      email: ticket.email,
      subject: ticket.subject,
      source: ticket.source ?? 'web',
      userStats: stats ?? null,
      diagnostics: diag ?? null,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2));
      setCopiedDiag(true);
      window.setTimeout(() => setCopiedDiag(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const priorityBadgeClass =
    ticket.priority === 'high'
      ? 'parry-badge-danger'
      : ticket.priority === 'low'
        ? ''
        : 'parry-badge-accent';

  return (
    <article
      style={{
        padding: 16,
        borderRadius: 16,
        backgroundColor: 'var(--s-low)',
        border: '1px solid var(--hairline)',
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      {/* Ticket Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
        <strong style={{ fontSize: 14.5, lineHeight: 1.4, minWidth: 0, flex: '1 1 200px', overflowWrap: 'anywhere' }}>
          {ticket.subject}
        </strong>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {isDesktop && <span className="parry-badge parry-badge-accent">Desktop app</span>}
          {ticket.source === 'web' && <span className="parry-badge">Website</span>}
          <span className={`parry-badge ${priorityBadgeClass}`}>
            {formatPriorityName(ticket.priority, tr)}
          </span>
          <span className="parry-badge">{formatPlatformName(ticket.platform)}</span>
          <span
            className={`parry-badge ${
              ticket.status === 'resolved'
                ? 'parry-badge-active'
                : ticket.status === 'in_review'
                  ? 'parry-badge-accent'
                  : 'parry-badge-warn'
            }`}
          >
            {formatStatusName(ticket.status)}
          </span>
        </div>
      </div>

      {/* Ticket Message */}
      <div style={{ fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.6, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
        {ticket.message}
      </div>

      <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)', display: 'flex', flexWrap: 'wrap', gap: '4px 10px' }}>
        <span>{ticket.email}</span>
        <span>·</span>
        <span>{formatCategoryName(ticket.category)}</span>
        <span>·</span>
        <span>v{ticket.appVersion || '0.4.0'}</span>
        <span>·</span>
        <span>{formatTimestamp(ticket.createdAt)}</span>
      </div>

      {/* Collapsible Member Focus Summary (FeedbackUserStats) */}
      {hasStatsSection && (
        <div
          className="parry-surface"
          style={{ borderRadius: 12, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <button
            type="button"
            aria-expanded={statsOpen}
            onClick={() => setStatsOpen((v) => !v)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--ink)',
              cursor: 'pointer',
              fontFamily: 'var(--font-sans)',
              textAlign: 'left',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
              <IconTelemetry size={15} />
              <span>{tr('adminUserStatsTitle')}</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {stats ? (
                <span className="parry-badge tabular" style={{ height: 22, fontSize: 11 }}>
                  {stats.completedSessions} sessions · {stats.deepWorkHours}h · {Math.round(stats.completionRate)}%
                </span>
              ) : (
                <span className="parry-badge" style={{ height: 22, fontSize: 11 }}>
                  Not attached
                </span>
              )}
              <span
                style={{
                  display: 'inline-flex',
                  color: 'var(--ink-2)',
                  transform: statsOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 160ms var(--ease-effect)',
                }}
              >
                <IconChevronDown size={15} />
              </span>
            </span>
          </button>

          {statsOpen && (
            stats ? (
              <div className="parry-admin-stats-grid" style={{ paddingTop: 6, borderTop: '1px solid var(--hairline)' }}>
                <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                  <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{tr('sessionsCompletedLabel')}</div>
                  <div className="tabular" style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                    {stats.completedSessions} / {stats.totalSessions}
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                  <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{tr('deepWorkHours')}</div>
                  <div className="tabular" style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                    {stats.deepWorkHours}h ({stats.totalFocusMinutes}m)
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                  <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{tr('completionRate')}</div>
                  <div className="tabular" style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                    {Math.round(stats.completionRate)}%
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                  <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{tr('interceptionsBlocked')}</div>
                  <div className="tabular" style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                    {stats.interceptionsBlocked}
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                  <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{tr('streakCurrent')}</div>
                  <div className="tabular" style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                    {stats.currentStreakDays}d
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                  <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{tr('streakLongest')}</div>
                  <div className="tabular" style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                    {stats.longestStreakDays}d
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                  <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>Active rules & schedules</div>
                  <div className="tabular" style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                    {stats.activePoliciesCount} rules · {stats.schedulesCount} schedules
                  </div>
                </div>
                <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                  <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{tr('planLabel')}</div>
                  <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>
                    {formatPlanName(stats.planTier, tr)}
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', paddingTop: 4, borderTop: '1px solid var(--hairline)' }}>
                Focus summary was not included with this message.
              </div>
            )
          )}
        </div>
      )}

      {/* Collapsible Diagnostic Report (FeedbackDiagnostics) */}
      {hasDiagSection && (
        <div
          className="parry-surface"
          style={{ borderRadius: 12, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <button
            type="button"
            aria-expanded={diagOpen}
            onClick={() => setDiagOpen((v) => !v)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--ink)',
              cursor: 'pointer',
              fontFamily: 'var(--font-sans)',
              textAlign: 'left',
              flexWrap: 'wrap',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
              <IconCpu size={15} />
              <span>{tr('adminDiagBundleTitle')}</span>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {diag ? (
                <span className="parry-badge tabular" style={{ height: 22, fontSize: 11 }}>
                  v{diag.appVersion} · {diag.recentErrors?.length ?? 0} errors
                </span>
              ) : (
                <span className="parry-badge" style={{ height: 22, fontSize: 11 }}>
                  Not attached
                </span>
              )}
              <span
                style={{
                  display: 'inline-flex',
                  color: 'var(--ink-2)',
                  transform: diagOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 160ms var(--ease-effect)',
                }}
              >
                <IconChevronDown size={15} />
              </span>
            </span>
          </button>

          {diagOpen && (
            diag ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8, borderTop: '1px solid var(--hairline)' }}>
                <div className="parry-admin-stats-grid">
                  <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                    <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>App version</div>
                    <div className="tabular" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                      v{diag.appVersion}
                    </div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                    <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>Windows / OS</div>
                    <div className="tabular" style={{ fontSize: 13, fontWeight: 600, marginTop: 2, overflowWrap: 'anywhere' }}>
                      {diag.osVersion || diag.os} ({diag.arch})
                    </div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                    <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>Memory</div>
                    <div className="tabular" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                      {typeof diag.totalMemoryMb === 'number' && diag.totalMemoryMb > 0
                        ? `${(diag.totalMemoryMb / 1024).toFixed(1)} GB (${diag.totalMemoryMb} MB)`
                        : '—'}
                    </div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                    <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>CPU cores</div>
                    <div className="tabular" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                      {diag.cpuCount ?? '—'}
                    </div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                    <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>Sync status</div>
                    <div className="tabular" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                      {diag.syncEnabled
                        ? `${diag.syncStatus} (${diag.pendingSyncCount ?? 0} pending)`
                        : tr('localMode')}
                    </div>
                    <div className="tabular" style={{ fontSize: 11, color: 'var(--ink-2)', marginTop: 2 }}>
                      Last synced: {diag.lastSyncedAt ? formatTimestamp(diag.lastSyncedAt) : 'Never'}
                    </div>
                  </div>
                  <div style={{ padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)' }}>
                    <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>App engine & locale</div>
                    <div className="tabular" style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                      {diag.engine || 'desktop'} · {(diag.locale || 'en').toUpperCase()} · {diag.theme || 'dark'}
                    </div>
                  </div>
                </div>

                {/* Recent Errors */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 12, fontWeight: 600 }}>
                    Recent error list ({diag.recentErrors?.length ?? 0})
                  </div>
                  {!diag.recentErrors || diag.recentErrors.length === 0 ? (
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                      No recent app errors recorded.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 180, overflowY: 'auto' }}>
                      {diag.recentErrors.map((errItem, idx) => (
                        <div
                          key={idx}
                          className="tabular"
                          style={{
                            padding: '8px 10px',
                            borderRadius: 8,
                            backgroundColor: 'var(--s-low)',
                            fontSize: 11.5,
                            overflowWrap: 'anywhere',
                          }}
                        >
                          <span style={{ color: 'var(--ink-2)' }}>{formatTimestamp(errItem.timestamp)}</span>{' '}
                          <strong>[{errItem.source}]</strong> {errItem.message}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* JSON Preview & Copy */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="parry-btn"
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    onClick={() => setJsonOpen((v) => !v)}
                  >
                    {jsonOpen ? 'Hide JSON' : 'Preview JSON'}
                  </button>
                  <button
                    type="button"
                    className="parry-btn parry-btn-tonal"
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    onClick={() => void handleCopyDiag()}
                  >
                    {copiedDiag ? <IconCheck size={13} /> : <IconCopy size={13} />}
                    <span>{copiedDiag ? tr('supportCopied') : 'Copy diagnostics'}</span>
                  </button>
                </div>

                {jsonOpen && (
                  <pre
                    className="tabular"
                    style={{
                      margin: 0,
                      padding: 12,
                      borderRadius: 10,
                      backgroundColor: 'var(--s-low)',
                      border: '1px solid var(--hairline)',
                      fontSize: 11.5,
                      overflowX: 'auto',
                      maxHeight: 240,
                      maxWidth: '100%',
                    }}
                  >
                    {JSON.stringify(diag, null, 2)}
                  </pre>
                )}
              </div>
            ) : (
              <div style={{ fontSize: 12.5, color: 'var(--ink-2)', paddingTop: 4, borderTop: '1px solid var(--hairline)' }}>
                The sender opted out of attaching app diagnostic details.
              </div>
            )
          )}
        </div>
      )}

      {/* Inline Reply + Status Controls */}
      {ticket.id && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <input
            type="text"
            data-no-track="true"
            className="parry-input"
            style={{ flex: '1 1 200px', minWidth: 0 }}
            placeholder="Write a polite team reply..."
            value={replyDraft}
            onChange={(e) => onReplyChange(e.target.value)}
          />
          <button
            type="button"
            disabled={saving}
            className="parry-btn"
            style={{ height: 38 }}
            onClick={() => onSaveStatus('in_review')}
          >
            In Review
          </button>
          <button
            type="button"
            disabled={saving}
            className="parry-btn parry-btn-primary"
            style={{ height: 38 }}
            onClick={() => onSaveStatus('resolved')}
          >
            <IconCheck size={14} />
            <span>Resolved</span>
          </button>
        </div>
      )}
    </article>
  );
}

export function AdminPage({ user, isFounder, onNotify, t }: AdminPageProps) {
  const tr = useMemo(() => t ?? createTranslator(detectBrowserLocale()), [t]);

  const [selfFounder, setSelfFounder] = useState(false);
  useEffect(() => {
    if (isFounder !== undefined) return;
    if (!user) {
      setSelfFounder(false);
      return;
    }
    let active = true;
    setSelfFounder(false);
    void isFounderUser(user.uid).then((ok) => {
      if (active) setSelfFounder(ok);
    });
    return () => {
      active = false;
    };
  }, [user, isFounder]);

  const effectiveFounder = isFounder !== undefined ? Boolean(user && isFounder) : Boolean(user && selfFounder);

  const [section, setSection] = useState<StudioSection>('overview');
  const [loading, setLoading] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [vipLinks, setVipLinks] = useState<VipLink[]>([]);
  const [tickets, setTickets] = useState<FeedbackTicket[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [batches, setBatches] = useState<TelemetryBatch[]>([]);
  const [changelogs, setChangelogs] = useState<ChangelogEntry[]>([]);
  const [runtimeCfg, setRuntimeCfg] = useState<SystemRuntimeConfig>(DEFAULT_RUNTIME_CONFIG);
  const [cfgSavedMsg, setCfgSavedMsg] = useState<string | null>(null);
  const [otaManifest, setOtaManifest] = useState<OtaManifest | null>(null);
  const [otaSource, setOtaSource] = useState('parry-focus.web.app/downloads/latest.json');

  const [permissionDeniedCols, setPermissionDeniedCols] = useState<DbCollectionName[]>([]);
  const [studioNotice, setStudioNotice] = useState<{ text: string; tone: 'info' | 'warn' | 'danger' | 'success' } | null>(null);
  const [copiedUid, setCopiedUid] = useState(false);
  const [copiedVipCode, setCopiedVipCode] = useState<string | null>(null);

  const [dbDocs, setDbDocs] = useState<Record<DbCollectionName, RawDocRecord[]>>({
    users: [],
    feedback: [],
    changelogs: [],
    vip_links: [],
    telemetry_batches: [],
    user_entitlement_overrides: [],
    admin_audit_logs: [],
    system_config: [],
  });

  // People & Health filters + bulk selection
  const [memberSearch, setMemberSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | PlanTier>('all');
  const [trustFilter, setTrustFilter] = useState<'all' | TrustStatus>('all');
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [bulkPlan, setBulkPlan] = useState<PlanTier>('pro_yearly');
  const [inspectedUid, setInspectedUid] = useState<string | null>(null);

  // Usage & Insights filter
  const [selectedRoute, setSelectedRoute] = useState<string>('all');

  // Releases & VIP drafts + Live Desktop OTA Notice drafts
  const [newVipCode, setNewVipCode] = useState('');
  const [newVipNote, setNewVipNote] = useState('');
  const [clVersion, setClVersion] = useState('0.4.0');
  const [clTitle, setClTitle] = useState('');
  const [clDate, setClDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [clChannel, setClChannel] = useState<'stable' | 'beta'>('stable');
  const [clPlatforms, setClPlatforms] = useState('Windows 11, Windows 10, Web Account');
  const [clSummary, setClSummary] = useState('');
  const [clHighlights, setClHighlights] = useState('');
  const [otaVersionInput, setOtaVersionInput] = useState('0.4.0');
  const [otaUrgencyInput, setOtaUrgencyInput] = useState<UpdateUrgency>('recommended');
  const [otaNotesInput, setOtaNotesInput] = useState(
    DEFAULT_RUNTIME_CONFIG.releaseNotes || '',
  );

  // Support Inbox filters, drafts, and busy ticket ID
  const [ticketPlatform, setTicketPlatform] = useState<'all' | FeedbackPlatform>('all');
  const [ticketStatus, setTicketStatus] = useState<'all' | FeedbackTicket['status']>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingTicketId, setSavingTicketId] = useState<string | null>(null);

  const pushNotice = (text: string, tone: 'info' | 'success' | 'warn' | 'danger' = 'info') => {
    setStudioNotice({ text, tone });
    onNotify?.(text, tone);
  };

  // Global Ctrl+K shortcut inside Founder Studio
  useEffect(() => {
    if (!effectiveFounder || !user) return;
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [effectiveFounder, user]);

  const loadOtaStatus = async () => {
    try {
      const res = await fetch('/downloads/latest.json', { cache: 'no-store' });
      if (res.ok) {
        setOtaManifest((await res.json()) as OtaManifest);
        setOtaSource('parry-focus.web.app/downloads/latest.json');
        return;
      }
    } catch {
      // fallback to GitHub Releases
    }
    try {
      const ghRes = await fetch('https://api.github.com/repos/achala500/parry-launch/releases/latest');
      if (ghRes.ok) {
        const rel = (await ghRes.json()) as { tag_name?: string; body?: string; published_at?: string };
        setOtaManifest({
          version: (rel.tag_name || '0.4.0').replace(/^v/, ''),
          notes: rel.body || 'GitHub Release',
          pub_date: rel.published_at || new Date().toISOString(),
          platforms: {},
        });
        setOtaSource('GitHub Releases');
      }
    } catch {
      // offline
    }
  };

  const loadAll = async () => {
    if (!effectiveFounder || !user) return;
    setLoading(true);
    const db = getFirebaseDb();
    const denied: DbCollectionName[] = [];
    let firstNonPermissionErr: string | null = null;

    const safely = async <T,>(col: DbCollectionName, fn: () => Promise<T>): Promise<T | null> => {
      try {
        return await fn();
      } catch (err) {
        const mapped = mapFirebaseError(err, tr);
        if (mapped.isPermissionDenied) {
          denied.push(col);
        } else if (!firstNonPermissionErr) {
          firstNonPermissionErr = mapped.message;
        }
        return null;
      }
    };

    try {
      const [uSnap, vSnap, fSnap, aSnap, tSnap, cSnap, oSnap, sysSnap] = await Promise.all([
        safely('users', () => getDocs(query(collection(db, 'users'), limit(120)))),
        safely('vip_links', () => getDocs(query(collection(db, 'vip_links'), limit(60)))),
        safely('feedback', () => getDocs(query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(80)))),
        safely('admin_audit_logs', () =>
          getDocs(query(collection(db, 'admin_audit_logs'), orderBy('timestamp', 'desc'), limit(80))),
        ),
        safely('telemetry_batches', () =>
          getDocs(query(collection(db, 'telemetry_batches'), orderBy('createdAt', 'desc'), limit(160))),
        ),
        safely('changelogs', () => getDocs(query(collection(db, 'changelogs'), orderBy('date', 'desc'), limit(40)))),
        safely('user_entitlement_overrides', () =>
          getDocs(query(collection(db, 'user_entitlement_overrides'), limit(80))),
        ),
        safely('system_config', () => getDoc(doc(db, 'system_config', 'runtime'))),
      ]);

      setPermissionDeniedCols(denied);
      if (firstNonPermissionErr) {
        setStudioNotice({ text: firstNonPermissionErr, tone: 'warn' });
      } else if (denied.length === 0) {
        setStudioNotice((prev) => (prev?.tone === 'danger' || prev?.tone === 'warn' ? null : prev));
      }

      const rows: MemberRecord[] = uSnap
        ? uSnap.docs.map((d) => {
            const data = d.data();
            return {
              uid: d.id,
              email: String(data.email || '—'),
              displayName: String(data.displayName || ''),
              handle: String(data.handle || ''),
              bio: String(data.bio || ''),
              photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
              plan: (data.plan as PlanTier) || 'free',
              syncEnabled: data.syncEnabled !== false,
              paused: Boolean(data.paused),
              founderNote: String(data.founderNote || ''),
              updatedAt: String(data.updatedAt || ''),
              createdAt: String(data.createdAt || ''),
            };
          })
        : [];
      setMembers(rows);
      setVipLinks(vSnap ? vSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VipLink, 'id'>) })) : []);
      setTickets(fSnap ? fSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackTicket, 'id'>) })) : []);
      setLogs(aSnap ? aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) })) : []);
      setBatches(tSnap ? tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TelemetryBatch, 'id'>) })) : []);
      setChangelogs(cSnap ? cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChangelogEntry, 'id'>) })) : []);

      const mergedCfg: SystemRuntimeConfig = sysSnap?.exists()
        ? { ...DEFAULT_RUNTIME_CONFIG, ...(sysSnap.data() as Partial<SystemRuntimeConfig>) }
        : DEFAULT_RUNTIME_CONFIG;
      setRuntimeCfg(mergedCfg);
      setOtaVersionInput(mergedCfg.latestVersion || '0.4.0');
      setOtaUrgencyInput(mergedCfg.updateUrgency || 'recommended');
      setOtaNotesInput(mergedCfg.releaseNotes || DEFAULT_RUNTIME_CONFIG.releaseNotes || '');

      setDbDocs({
        users: uSnap ? uSnap.docs.map((d) => ({ id: d.id, data: d.data() })) : [],
        feedback: fSnap ? fSnap.docs.map((d) => ({ id: d.id, data: d.data() })) : [],
        changelogs: cSnap ? cSnap.docs.map((d) => ({ id: d.id, data: d.data() })) : [],
        vip_links: vSnap ? vSnap.docs.map((d) => ({ id: d.id, data: d.data() })) : [],
        telemetry_batches: tSnap ? tSnap.docs.map((d) => ({ id: d.id, data: d.data() })) : [],
        user_entitlement_overrides: oSnap ? oSnap.docs.map((d) => ({ id: d.id, data: d.data() })) : [],
        admin_audit_logs: aSnap ? aSnap.docs.map((d) => ({ id: d.id, data: d.data() })) : [],
        system_config: sysSnap?.exists() ? [{ id: 'runtime', data: sysSnap.data() }] : [],
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (effectiveFounder && user) {
      void loadAll();
      void loadOtaStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveFounder, user]);

  const screenedMembers = useMemo(
    () => members.map((m) => ({ member: m, screening: screenMember(m, batches) })),
    [members, batches],
  );

  const analytics = useMemo(() => {
    const allEvents = batches.flatMap((b) =>
      (Array.isArray(b.events) ? b.events : []).map((ev) => ({ ...ev, batchSessionId: b.sessionId })),
    );
    const routes = Array.from(new Set(allEvents.map((e) => e.route).filter(Boolean))).sort();
    const filteredEvents =
      selectedRoute === 'all' ? allEvents : allEvents.filter((e) => e.route === selectedRoute);

    const grid = Array.from({ length: 100 }, () => 0);
    filteredEvents.forEach((ev) => {
      if ((ev.type === 'click' || ev.type === 'hover') && ev.x !== undefined && ev.y !== undefined) {
        const col = Math.min(9, Math.max(0, Math.floor(ev.x / 10)));
        const row = Math.min(9, Math.max(0, Math.floor(ev.y / 10)));
        grid[row * 10 + col] += ev.type === 'click' ? 3 : 1;
      }
    });
    const maxHeat = Math.max(1, ...grid);

    const funnelSteps = ['visit', 'pricing', 'download', 'walkthrough_step', 'session_start', 'session_complete'];
    const funnel = funnelSteps.map((step) => {
      const uniqueSessions = new Set(
        allEvents.filter((e) => e.type === 'funnel' && e.step === step).map((e) => e.batchSessionId),
      );
      return { step, label: formatJourneyStep(step), count: uniqueSessions.size };
    });
    const visits = funnel[0]?.count || 0;
    const downloads = funnel[2]?.count || 0;
    const downloadRate = visits > 0 ? Math.round((downloads / visits) * 100) : 0;

    const hotspots = allEvents.filter((e) => e.type === 'rage_click' || e.type === 'error');
    const frictionRate = allEvents.length > 0 ? Math.round((hotspots.length / allEvents.length) * 1000) / 10 : 0;

    const countBy = (getter: (b: TelemetryBatch) => string) => {
      const m = new Map<string, number>();
      batches.forEach((b) => {
        const k = getter(b) || 'Unknown';
        m.set(k, (m.get(k) ?? 0) + 1);
      });
      return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
    };

    const uniqueSessions = new Set(batches.map((b) => b.sessionId)).size;
    const trend = batches.slice(0, 8).reverse().map((b) => b.eventCount);

    return {
      routes,
      grid,
      maxHeat,
      funnel,
      downloadRate,
      frictionRate,
      hotspots: hotspots.slice(0, 20),
      uniqueSessions,
      trend: trend.length > 1 ? trend : [1, 2, 2, 3, 2],
      byOs: countBy((b) => b.os),
      byLocale: countBy((b) => b.locale),
      byRegion: countBy((b) => b.region),
    };
  }, [batches, selectedRoute]);

  // Strict /admins/{uid} gating: return clean 404 with zero data/hints for non-founders
  if (!user || !effectiveFounder) {
    return (
      <div
        className="parry-surface parry-enter"
        style={{
          maxWidth: 480,
          margin: '48px auto',
          padding: 36,
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: 'var(--s-high)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--ink-2)',
          }}
        >
          <IconLock size={20} />
        </div>
        <h1 className="display-tight" style={{ margin: 0, fontSize: 22 }}>
          {tr('adminLockedTitle')}
        </h1>
        <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 14 }}>{tr('adminLockedDesc')}</p>
      </div>
    );
  }

  const handleMutationError = (err: unknown) => {
    const mapped = mapFirebaseError(err, tr);
    if (mapped.isPermissionDenied) {
      setPermissionDeniedCols((prev) => (prev.length > 0 ? prev : ['users']));
    }
    pushNotice(mapped.message, 'danger');
    return mapped;
  };

  const logAction = async (action: string, target: string, detail: string) => {
    try {
      await addDoc(collection(getFirebaseDb(), 'admin_audit_logs'), {
        actorUid: user.uid,
        action,
        target,
        detail,
        timestamp: new Date().toISOString(),
      });
    } catch {
      // Do not fail primary action if audit write is blocked separately
    }
  };

  const handleChangePlan = async (uid: string, plan: PlanTier) => {
    const db = getFirebaseDb();
    const now = new Date().toISOString();
    try {
      await setDoc(doc(db, 'user_entitlement_overrides', uid), { plan, updatedAt: now }, { merge: true });
      await setDoc(doc(db, 'users', uid), { plan, updatedAt: now }, { merge: true });
      await logAction('set_plan', uid, `Updated plan to ${formatPlanName(plan, tr)}`);
      await loadAll();
    } catch (err) {
      handleMutationError(err);
      throw err;
    }
  };

  const handleBulkAssignPlan = async () => {
    if (selectedUids.length === 0) return;
    const db = getFirebaseDb();
    const now = new Date().toISOString();
    try {
      for (const uid of selectedUids) {
        await setDoc(doc(db, 'user_entitlement_overrides', uid), { plan: bulkPlan, updatedAt: now }, { merge: true });
        await setDoc(doc(db, 'users', uid), { plan: bulkPlan, updatedAt: now }, { merge: true });
      }
      await logAction('bulk_set_plan', `${selectedUids.length} members`, `Assigned ${formatPlanName(bulkPlan, tr)}`);
      pushNotice(`Updated plan for ${selectedUids.length} members.`, 'success');
      setSelectedUids([]);
      await loadAll();
    } catch (err) {
      handleMutationError(err);
    }
  };

  const handleTogglePause = async (uid: string, paused: boolean) => {
    try {
      await setDoc(
        doc(getFirebaseDb(), 'users', uid),
        { paused, updatedAt: new Date().toISOString() },
        { merge: true },
      );
      await logAction(paused ? 'pause_account' : 'restore_account', uid, paused ? 'Account paused' : 'Account restored');
      await loadAll();
    } catch (err) {
      handleMutationError(err);
      throw err;
    }
  };

  const handleSaveNote = async (uid: string, founderNote: string) => {
    try {
      await setDoc(
        doc(getFirebaseDb(), 'users', uid),
        { founderNote, updatedAt: new Date().toISOString() },
        { merge: true },
      );
      await logAction('update_founder_note', uid, founderNote.slice(0, 60) || 'Cleared note');
      await loadAll();
    } catch (err) {
      handleMutationError(err);
      throw err;
    }
  };

  const handleSaveRuntimeConfig = async (next: SystemRuntimeConfig) => {
    const prevCfg = runtimeCfg;
    const payload: SystemRuntimeConfig = {
      ...next,
      updatedAt: new Date().toISOString(),
      updatedBy: user.uid,
    };
    setRuntimeCfg(payload);
    try {
      await setDoc(doc(getFirebaseDb(), 'system_config', 'runtime'), payload, { merge: true });
      await logAction(
        'update_runtime_config',
        'system_config/runtime',
        `maintenance=${payload.maintenanceMode}, signups=${payload.allowSignups}, regional=${payload.regionalPricingEnabled}`,
      );
      setCfgSavedMsg('Live site settings saved.');
      onNotify?.('Live site settings saved.', 'success');
      window.setTimeout(() => setCfgSavedMsg(null), 2600);
      void loadAll();
    } catch (err) {
      setRuntimeCfg(prevCfg);
      handleMutationError(err);
    }
  };

  const handleCreateVip = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = (newVipCode.trim() || `VIP-${Math.random().toString(36).slice(2, 8)}`).toUpperCase();
    try {
      await setDoc(doc(getFirebaseDb(), 'vip_links', code), {
        code,
        tier: 'lifetime_vip',
        maxUses: 1,
        uses: 0,
        revoked: false,
        note: newVipNote.trim() || 'Founder invite',
        createdAt: new Date().toISOString(),
        createdBy: user.uid,
      });
      await logAction('create_vip', code, newVipNote.trim() || 'Lifetime VIP link');
      setNewVipCode('');
      setNewVipNote('');
      pushNotice(`VIP invite ${code} created.`, 'success');
      void loadAll();
    } catch (err) {
      handleMutationError(err);
    }
  };

  const handleCreateChangelog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clVersion.trim() || !clTitle.trim()) return;
    const entry: Omit<ChangelogEntry, 'id'> = {
      version: clVersion.trim(),
      title: clTitle.trim(),
      date: clDate,
      channel: clChannel,
      platforms: clPlatforms
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      summary: clSummary.trim(),
      highlights: clHighlights
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      published: true,
    };
    try {
      await addDoc(collection(getFirebaseDb(), 'changelogs'), entry);
      await logAction('publish_release', `v${entry.version}`, entry.title);
      setClTitle('');
      setClSummary('');
      setClHighlights('');
      pushNotice(`Published v${entry.version} to Changelog.`, 'success');
      void loadAll();
    } catch (err) {
      handleMutationError(err);
    }
  };

  const handlePushLiveOtaNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanVer = otaVersionInput.trim() || '0.4.0';
    const nextCfg: SystemRuntimeConfig = {
      ...runtimeCfg,
      latestVersion: cleanVer,
      updateUrgency: otaUrgencyInput,
      releaseNotes: otaNotesInput.trim(),
      updatedAt: new Date().toISOString(),
      updatedBy: user.uid,
    };
    setRuntimeCfg(nextCfg);
    try {
      await setDoc(doc(getFirebaseDb(), 'system_config', 'runtime'), nextCfg, { merge: true });
      await logAction(
        'push_live_ota',
        `v${cleanVer}`,
        `urgency=${otaUrgencyInput}: ${otaNotesInput.trim().slice(0, 80)}`,
      );
      pushNotice(`Live desktop update notice pushed for v${cleanVer} (${otaUrgencyInput}).`, 'success');
      void loadAll();
    } catch (err) {
      handleMutationError(err);
    }
  };

  const handleSaveTicket = async (tk: FeedbackTicket, status: FeedbackTicket['status']) => {
    if (!tk.id) return;
    const adminNote = (replyDrafts[tk.id] ?? tk.adminNote ?? '').trim();
    setSavingTicketId(tk.id);
    try {
      await updateDoc(doc(getFirebaseDb(), 'feedback', tk.id), { status, adminNote });
      await logAction('update_support_ticket', tk.id, `${status}${adminNote ? ' · reply saved' : ''}`);
      pushNotice(`Ticket marked ${formatStatusName(status)}.`, 'success');
      await loadAll();
    } catch (err) {
      handleMutationError(err);
    } finally {
      setSavingTicketId(null);
    }
  };

  const filteredPeople = screenedMembers.filter(({ member, screening }) => {
    const q = memberSearch.trim().toLowerCase();
    const okQ =
      !q ||
      member.email.toLowerCase().includes(q) ||
      member.displayName.toLowerCase().includes(q) ||
      member.handle.toLowerCase().includes(q) ||
      member.uid.toLowerCase().includes(q);
    const okPlan = planFilter === 'all' || member.plan === planFilter;
    const okTrust = trustFilter === 'all' || screening.trustStatus === trustFilter;
    return okQ && okPlan && okTrust;
  });

  const filteredTickets = tickets.filter((tk) => {
    const okP = ticketPlatform === 'all' || tk.platform === ticketPlatform;
    const okS = ticketStatus === 'all' || tk.status === ticketStatus;
    return okP && okS;
  });

  const inspectedEntry = screenedMembers.find((item) => item.member.uid === inspectedUid) ?? null;
  const openTicketsCount = tickets.filter((tk) => tk.status !== 'resolved').length;
  const flaggedMembersCount = screenedMembers.filter((s) => s.screening.trustStatus !== 'Quiet').length;
  const avgHealthScore =
    screenedMembers.length > 0
      ? Math.round(
          screenedMembers.reduce((sum, item) => sum + item.screening.healthScore, 0) /
            screenedMembers.length,
        )
      : 0;

  const railItems: Array<{ id: StudioSection; label: string; badge?: string; icon: React.ReactNode }> = [
    { id: 'overview', label: tr('adminOverview'), icon: <IconTelemetry size={15} /> },
    {
      id: 'people',
      label: tr('adminPeople'),
      badge: flaggedMembersCount > 0 ? String(flaggedMembersCount) : undefined,
      icon: <IconUser size={15} />,
    },
    { id: 'behavior', label: tr('adminBehavior'), icon: <IconActivity size={15} /> },
    { id: 'releases', label: tr('adminReleases'), icon: <IconDownload size={15} /> },
    {
      id: 'inbox',
      label: tr('adminInbox'),
      badge: openTicketsCount > 0 ? String(openTicketsCount) : undefined,
      icon: <IconMessageSquare size={15} />,
    },
    { id: 'controls', label: tr('adminControls'), icon: <IconSliders size={15} /> },
    { id: 'data', label: tr('adminDatabase'), icon: <IconCpu size={15} /> },
  ];

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="parry-admin-shell parry-enter">
      <style>{STUDIO_STYLES}</style>

      {/* Slim 228px Left Command Rail (collapses cleanly on <= 960px) */}
      <aside className="parry-surface-low parry-admin-rail">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '2px 4px' }}>
          <span style={{ fontWeight: 700, fontSize: 13.5, letterSpacing: '0.02em' }}>{tr('adminTitle')}</span>
          <span className="parry-badge parry-badge-active tabular" style={{ height: 20, fontSize: 10.5 }}>
            {otaManifest ? `v${otaManifest.version}` : 'Live'}
          </span>
        </div>

        <button
          type="button"
          className="parry-btn"
          style={{ justifyContent: 'space-between', height: 36, padding: '0 12px', fontSize: 12, color: 'var(--ink-2)' }}
          onClick={() => setCmdOpen(true)}
        >
          <span>Quick jump...</span>
          <span
            className="tabular"
            style={{
              fontSize: 10.5,
              padding: '1px 5px',
              borderRadius: 5,
              backgroundColor: 'var(--s-low)',
              border: '1px solid var(--hairline)',
            }}
          >
            Ctrl K
          </span>
        </button>

        <nav className="parry-admin-nav" aria-label={tr('adminTitle')}>
          {railItems.map((item) => {
            const active = section === item.id;
            return (
              <motion.button
                key={item.id}
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                type="button"
                className="parry-btn parry-admin-nav-btn"
                style={{
                  position: 'relative',
                  color: active ? 'var(--accent-text)' : 'var(--ink-2)',
                  backgroundColor: 'transparent',
                  borderColor: 'transparent',
                }}
                onClick={() => setSection(item.id)}
              >
                {active && (
                  <motion.span
                    layoutId="admin-rail-active"
                    transition={SPRING_FAST}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 'inherit',
                      backgroundColor: 'var(--accent-tonal)',
                      border: '1px solid var(--accent-border)',
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className="parry-badge parry-badge-warn tabular"
                    style={{ position: 'relative', zIndex: 1, height: 19, padding: '0 7px', fontSize: 10.5 }}
                  >
                    {item.badge}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>

        <div style={{ borderTop: '1px solid var(--hairline)', paddingTop: 10 }}>
          <motion.button
            whileTap={TAP_PRESS}
            transition={SPRING_FAST}
            type="button"
            className="parry-btn"
            style={{ width: '100%', height: 34, fontSize: 12 }}
            disabled={loading}
            onClick={() => {
              void loadAll();
              void loadOtaStatus();
            }}
          >
            <motion.span
              animate={loading ? { rotate: 360 } : { rotate: 0 }}
              transition={
                loading
                  ? { repeat: Infinity, duration: 0.9, ease: 'linear' }
                  : SPRING_FAST
              }
              style={{ display: 'inline-flex' }}
            >
              <IconRefresh size={13} />
            </motion.span>
            <span>{loading ? 'Refreshing...' : 'Refresh data'}</span>
          </motion.button>
        </div>
      </aside>

      {/* Single-Focus Workspace Canvas */}
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Calm Firebase Rules / Founder Setup Banner when any collection returns permission-denied */}
        {permissionDeniedCols.length > 0 && (
          <div
            role="status"
            className="parry-surface-low"
            style={{
              padding: 16,
              borderRadius: 16,
              borderColor: 'var(--status-warn)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0, flex: '1 1 240px' }}>
                <span style={{ color: 'var(--status-warn)', flexShrink: 0, marginTop: 2 }}>
                  <IconAlertCircle size={18} />
                </span>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{tr('adminSetupBannerTitle')}</div>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 3, lineHeight: 1.55 }}>
                    {tr('adminSetupBannerDesc')} Follow <code className="tabular">docs/FIREBASE-CONSOLE-SETUP.md</code>{' '}
                    to publish <code className="tabular">firestore.rules</code> and confirm{' '}
                    <code className="tabular">/admins/{user.uid}</code> has <code className="tabular">role: &quot;FOUNDER&quot;</code>.
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  className="parry-btn"
                  style={{ height: 32, padding: '0 10px', fontSize: 12 }}
                  onClick={() => void handleCopyUid()}
                >
                  {copiedUid ? <IconCheck size={13} /> : <IconCopy size={13} />}
                  <span>{copiedUid ? tr('supportCopied') : 'Copy UID'}</span>
                </button>
                <button
                  type="button"
                  className="parry-btn parry-btn-tonal"
                  style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                  disabled={loading}
                  onClick={() => void loadAll()}
                >
                  <IconRefresh size={13} />
                  <span>Retry</span>
                </button>
              </div>
            </div>
            <div className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)', overflowWrap: 'anywhere' }}>
              Restricted collections ({permissionDeniedCols.length}): {permissionDeniedCols.join(', ')}
            </div>
          </div>
        )}

        {/* Calm Feedback Banner for Mutations / Errors */}
        <AnimatePresence>
          {studioNotice && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.985 }}
              transition={SPRING_FAST}
              role="status"
              className="parry-surface-low"
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                fontSize: 13,
                color:
                  studioNotice.tone === 'danger'
                    ? 'var(--status-danger)'
                    : studioNotice.tone === 'warn'
                      ? 'var(--status-warn)'
                      : studioNotice.tone === 'success'
                        ? 'var(--status-active)'
                        : 'var(--ink)',
              }}
            >
              <span>{studioNotice.text}</span>
              <button
                type="button"
                className="parry-btn parry-btn-ghost"
                style={{ height: 26, padding: '0 8px', fontSize: 11.5 }}
                onClick={() => setStudioNotice(null)}
              >
                {tr('closeLabel')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {/* 1. OVERVIEW */}
          {section === 'overview' && (
          <motion.div
            key="overview"
            variants={PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            transition={SPRING_DEFAULT}
            style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <h1 className="display-tight" style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>
                  {tr('adminOverview')}
                </h1>
                <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-2)' }}>
                  Product health, member status summary, and Windows desktop release status.
                </p>
              </div>
              {otaManifest && (
                <span className="parry-badge parry-badge-active tabular">
                  <IconDownload size={12} />
                  <span>
                    v{otaManifest.version} · {otaSource}
                  </span>
                </span>
              )}
            </div>

            <motion.div
              className="parry-admin-kpi-grid"
              variants={STAGGER_CONTAINER}
              initial="initial"
              animate="animate"
            >
              {[
                {
                  label: tr('adminPeople'),
                  value: String(members.length),
                  color: 'var(--accent)',
                  pts: [1, 2, 2, 3, Math.max(1, members.length)],
                },
                {
                  label: 'Active Sessions',
                  value: String(analytics.uniqueSessions),
                  color: 'var(--status-active)',
                  pts: analytics.trend,
                },
                {
                  label: 'Avg Focus Score',
                  value: screenedMembers.length > 0 ? String(avgHealthScore) : '--',
                  color: 'var(--accent)',
                  pts: screenedMembers.length > 0 ? screenedMembers.slice(0, 6).map((s) => s.screening.healthScore) : [0, 0],
                },
                {
                  label: 'Download Rate',
                  value: `${analytics.downloadRate}%`,
                  color: 'var(--accent)',
                  pts: analytics.funnel.map((f) => f.count),
                },
                {
                  label: 'Issue Rate',
                  value: `${analytics.frictionRate}%`,
                  color: analytics.frictionRate > 5 ? 'var(--status-danger)' : 'var(--status-warn)',
                  pts: [0, 1, 0, analytics.hotspots.length],
                },
              ].map((kpi) => (
                <motion.div
                  key={kpi.label}
                  variants={STAGGER_ITEM}
                  whileHover={HOVER_LIFT}
                  transition={SPRING_FAST}
                  className="parry-surface parry-admin-kpi-card"
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{kpi.label}</div>
                    <div className="tabular display-tight" style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>
                      {kpi.value}
                    </div>
                  </div>
                  <Sparkline points={kpi.pts} color={kpi.color} />
                </motion.div>
              ))}
            </motion.div>

            <div className="parry-grid-12">
              <section className="parry-surface col-span-7 parry-admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>Quick Actions</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button type="button" className="parry-btn parry-btn-primary" onClick={() => setSection('people')}>
                    Review people ({flaggedMembersCount} need check)
                  </button>
                  <button type="button" className="parry-btn" onClick={() => setSection('releases')}>
                    Publish release note
                  </button>
                  <button type="button" className="parry-btn" onClick={() => setSection('inbox')}>
                    Open {tr('adminInbox')} ({openTicketsCount})
                  </button>
                  <button type="button" className="parry-btn" onClick={() => setSection('controls')}>
                    <IconSettings size={14} />
                    <span>{tr('adminControls')}</span>
                  </button>
                </div>
              </section>

              <aside className="parry-surface-low col-span-5 parry-admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>Live Site Status</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                  <span style={{ color: 'var(--ink-2)' }}>New sign-ups</span>
                  <span className={`parry-badge ${runtimeCfg.allowSignups ? 'parry-badge-active' : 'parry-badge-warn'}`}>
                    {runtimeCfg.allowSignups ? 'Open' : 'Paused'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                  <span style={{ color: 'var(--ink-2)' }}>Fair regional pricing</span>
                  <span className={`parry-badge ${runtimeCfg.regionalPricingEnabled ? 'parry-badge-active' : ''}`}>
                    {runtimeCfg.regionalPricingEnabled ? 'Enabled' : 'Global USD'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 }}>
                  <span style={{ color: 'var(--ink-2)' }}>Maintenance notice</span>
                  <span className={`parry-badge ${runtimeCfg.maintenanceMode ? 'parry-badge-danger' : 'parry-badge-active'}`}>
                    {runtimeCfg.maintenanceMode ? 'Active' : 'Normal'}
                  </span>
                </div>
              </aside>
            </div>
          </motion.div>
        )}

        {/* 2. PEOPLE & HEALTH */}
        {section === 'people' && (
          <motion.section
            key="people"
            variants={PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            transition={SPRING_DEFAULT}
            className="parry-surface parry-admin-card"
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
                  People & Health
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-2)' }}>
                  Account health, activity level, and access controls from signed-in profiles and opted-in insights.
                </p>
              </div>
              {selectedUids.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <select
                    className="parry-select"
                    style={{ width: 155, minHeight: 34 }}
                    value={bulkPlan}
                    onChange={(e) => setBulkPlan(e.target.value as PlanTier)}
                  >
                    <option value="free">{tr('planFree')}</option>
                    <option value="pro_monthly">{tr('planProMonthly')}</option>
                    <option value="pro_yearly">{tr('planProYearly')}</option>
                    <option value="lifetime_vip">{tr('planLifetime')}</option>
                  </select>
                  <button
                    type="button"
                    className="parry-btn parry-btn-primary"
                    style={{ height: 34 }}
                    onClick={() => void handleBulkAssignPlan()}
                  >
                    Apply to {selectedUids.length}
                  </button>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <input
                type="text"
                className="parry-input"
                style={{ flex: '1 1 200px', minWidth: 0 }}
                placeholder="Search by name, @handle, email, or account ID..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
              />
              <select
                className="parry-select"
                style={{ flex: '0 1 150px', minWidth: 130 }}
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value as 'all' | PlanTier)}
              >
                <option value="all">All plans</option>
                <option value="free">{tr('planFree')}</option>
                <option value="pro_monthly">{tr('planProMonthly')}</option>
                <option value="pro_yearly">{tr('planProYearly')}</option>
                <option value="lifetime_vip">{tr('planLifetime')}</option>
              </select>
              <select
                className="parry-select"
                style={{ flex: '0 1 160px', minWidth: 140 }}
                value={trustFilter}
                onChange={(e) => setTrustFilter(e.target.value as 'all' | TrustStatus)}
              >
                <option value="all">All statuses</option>
                <option value="Quiet">Quiet</option>
                <option value="Watch">Watch</option>
                <option value="Needs Check">Needs Check</option>
              </select>
            </div>

            {filteredPeople.length === 0 ? (
              <div style={{ color: 'var(--ink-2)', fontSize: 13.5, padding: 12 }}>
                No members match these filters.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {filteredPeople.map(({ member, screening }) => {
                  const checked = selectedUids.includes(member.uid);
                  const trustClass =
                    screening.trustStatus === 'Quiet'
                      ? 'parry-badge-active'
                      : screening.trustStatus === 'Watch'
                        ? 'parry-badge-warn'
                        : 'parry-badge-danger';
                  return (
                    <div
                      key={member.uid}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        padding: 14,
                        borderRadius: 14,
                        backgroundColor: 'var(--s-low)',
                        border: '1px solid var(--hairline)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: '1 1 220px' }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          aria-label={`Select ${member.displayName || member.email}`}
                          onChange={() =>
                            setSelectedUids((prev) =>
                              checked ? prev.filter((id) => id !== member.uid) : [...prev, member.uid],
                            )
                          }
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 14, overflowWrap: 'anywhere' }}>
                            {member.displayName || member.email}
                            {member.paused && (
                              <span className="parry-badge parry-badge-danger" style={{ marginLeft: 8 }}>
                                Paused
                              </span>
                            )}
                          </div>
                          <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)', overflowWrap: 'anywhere' }}>
                            {member.handle ? `@${member.handle} · ` : ''}
                            {member.email}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ width: 84 }} title={`Account health: ${screening.healthLabel}`}>
                          <div style={{ fontSize: 11, color: 'var(--ink-2)', marginBottom: 3 }}>
                            {screening.healthLabel}
                          </div>
                          <div style={{ height: 5, borderRadius: 9999, backgroundColor: 'var(--s-high)', overflow: 'hidden' }}>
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
                              }}
                            />
                          </div>
                        </div>
                        <span className={`parry-badge ${trustClass}`}>{screening.trustStatus}</span>
                        <span className="parry-badge parry-badge-accent">{formatPlanName(member.plan, tr)}</span>
                        <button
                          type="button"
                          className="parry-btn parry-btn-tonal"
                          style={{ height: 34 }}
                          onClick={() => setInspectedUid(member.uid)}
                        >
                          Inspect
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.section>
        )}

        {/* 3. USAGE & INSIGHTS */}
        {section === 'behavior' && (
          <motion.div
            key="behavior"
            variants={PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            transition={SPRING_DEFAULT}
            className="parry-grid-12"
          >
            <section className="parry-surface col-span-7 parry-admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontWeight: 600, fontSize: 16 }}>Page Activity Map</span>
                <select
                  className="parry-select"
                  style={{ width: 185, minHeight: 34 }}
                  value={selectedRoute}
                  onChange={(e) => setSelectedRoute(e.target.value)}
                >
                  <option value="all">All pages</option>
                  {analytics.routes.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: 4 }}>
                {analytics.grid.map((val, idx) => {
                  const ratio = val / analytics.maxHeat;
                  const bg =
                    val === 0
                      ? 'var(--s-low)'
                      : ratio < 0.35
                        ? 'var(--accent-tonal)'
                        : ratio < 0.7
                          ? 'var(--accent)'
                          : 'var(--status-danger)';
                  return (
                    <motion.div
                      key={idx}
                      whileHover={{ scale: 1.15, y: -2 }}
                      transition={SPRING_FAST}
                      title={`Area (${(idx % 10) * 10}%, ${Math.floor(idx / 10) * 10}%): ${val} interactions`}
                      style={{
                        aspectRatio: '16 / 10',
                        borderRadius: 6,
                        backgroundColor: bg,
                        border: '1px solid var(--hairline)',
                        cursor: 'default',
                      }}
                    />
                  );
                })}
              </div>

              <div style={{ paddingTop: 12, borderTop: '1px solid var(--hairline)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Onboarding & Download Funnel</div>
                <div style={{ width: '100%', height: 220 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analytics.funnel}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
                    >
                      <XAxis type="number" tick={{ fill: 'var(--ink-2)', fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={120}
                        tick={{ fill: 'var(--ink-2)', fontSize: 11.5 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--s)',
                          border: '1px solid var(--hairline-strong)',
                          borderRadius: 12,
                          color: 'var(--ink)',
                          fontSize: 12,
                        }}
                      />
                      <Bar dataKey="count" name="Sessions" fill="var(--accent)" radius={[0, 6, 6, 0]} barSize={16} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>

            <aside className="parry-surface-low col-span-5 parry-admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 10 }}>
                <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>Operating System</div>
                  {analytics.byOs.length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>No data yet</div>
                  ) : (
                    analytics.byOs.slice(0, 4).map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <span>{k}</span>
                        <span className="tabular">{v}</span>
                      </div>
                    ))
                  )}
                </div>
                <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>{tr('languageLabel')}</div>
                  {analytics.byLocale.length === 0 ? (
                    <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>No data yet</div>
                  ) : (
                    analytics.byLocale.slice(0, 4).map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <span className="tabular">{k.toUpperCase()}</span>
                        <span className="tabular">{v}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>Top Time Zones</div>
                {analytics.byRegion.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>No time zone summary yet</div>
                ) : (
                  analytics.byRegion.slice(0, 4).map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                      <span>{k}</span>
                      <span className="tabular">{v}</span>
                    </div>
                  ))
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13.5 }}>
                  <IconAlert size={14} />
                  <span>Repeated Clicks & App Issues</span>
                </div>
                {analytics.hotspots.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                    No repeated clicks or app issues reported.
                  </div>
                ) : (
                  analytics.hotspots.slice(0, 6).map((h, i) => (
                    <div key={i} className="parry-surface" style={{ padding: 10, borderRadius: 10, fontSize: 12, overflowWrap: 'anywhere' }}>
                      <span className={`parry-badge ${h.type === 'error' ? 'parry-badge-danger' : 'parry-badge-warn'}`}>
                        {h.type === 'error' ? 'App issue' : 'Repeated clicks'}
                      </span>{' '}
                      <span className="tabular">{h.route}</span> · {h.label || h.trackId || `${h.x}%, ${h.y}%`}
                    </div>
                  ))
                )}
              </div>
            </aside>
          </motion.div>
        )}

        {/* 4. RELEASES & VIP */}
        {section === 'releases' && (
          <motion.div
            key="releases"
            variants={PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            transition={SPRING_DEFAULT}
            style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20, alignItems: 'start' }}>
              <section className="parry-surface parry-admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontWeight: 600, fontSize: 16 }}>Publish Release Note</div>
                <form onSubmit={handleCreateChangelog} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="parry-admin-release-fields">
                    <input
                      type="text"
                      required
                      className="parry-input tabular"
                      placeholder="0.4.0"
                      value={clVersion}
                      onChange={(e) => setClVersion(e.target.value)}
                    />
                    <input
                      type="date"
                      required
                      className="parry-input tabular"
                      value={clDate}
                      onChange={(e) => setClDate(e.target.value)}
                    />
                    <select
                      className="parry-select"
                      value={clChannel}
                      onChange={(e) => setClChannel(e.target.value as 'stable' | 'beta')}
                    >
                      <option value="stable">{tr('changelogStable')}</option>
                      <option value="beta">{tr('changelogBeta')}</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    required
                    className="parry-input"
                    placeholder="Release title"
                    value={clTitle}
                    onChange={(e) => setClTitle(e.target.value)}
                  />
                  <input
                    type="text"
                    className="parry-input"
                    placeholder="Platforms (comma-separated)"
                    value={clPlatforms}
                    onChange={(e) => setClPlatforms(e.target.value)}
                  />
                  <textarea
                    className="parry-textarea"
                    placeholder="Plain-language summary"
                    value={clSummary}
                    onChange={(e) => setClSummary(e.target.value)}
                    style={{ minHeight: 68 }}
                  />
                  <textarea
                    className="parry-textarea"
                    placeholder="Highlights (one per line)"
                    value={clHighlights}
                    onChange={(e) => setClHighlights(e.target.value)}
                    style={{ minHeight: 80 }}
                  />
                  <button type="submit" className="parry-btn parry-btn-primary">
                    <IconPlus size={14} />
                    <span>Publish to {tr('navChangelog')}</span>
                  </button>
                </form>
              </section>

              <aside className="parry-surface-low parry-admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Live Push Update Notice to Installed Desktop Apps */}
                <form
                  onSubmit={handlePushLiveOtaNotice}
                  className="parry-surface"
                  style={{ padding: 16, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 600, fontSize: 15 }}>Push Live Desktop Update Notice</span>
                    <span className="parry-badge parry-badge-accent tabular">
                      v{runtimeCfg.latestVersion || '0.4.0'} · {runtimeCfg.updateUrgency || 'silent'}
                    </span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <input
                      type="text"
                      required
                      className="parry-input tabular"
                      placeholder="0.4.0"
                      value={otaVersionInput}
                      onChange={(e) => setOtaVersionInput(e.target.value)}
                    />
                    <select
                      className="parry-select"
                      value={otaUrgencyInput}
                      onChange={(e) => setOtaUrgencyInput(e.target.value as UpdateUrgency)}
                    >
                      <option value="silent">Silent (no banner)</option>
                      <option value="recommended">Recommended</option>
                      <option value="critical">Critical</option>
                    </select>
                  </div>
                  <textarea
                    className="parry-textarea"
                    style={{ minHeight: 64 }}
                    placeholder="Release notice summary shown inside desktop app..."
                    value={otaNotesInput}
                    onChange={(e) => setOtaNotesInput(e.target.value)}
                  />
                  <button type="submit" className="parry-btn parry-btn-tonal">
                    <IconDownload size={14} />
                    <span>Push update notice</span>
                  </button>
                </form>

                <div className="parry-surface" style={{ padding: 16, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 600 }}>Desktop Update Feed</span>
                    <span className="parry-badge parry-badge-active tabular">
                      {otaManifest ? `v${otaManifest.version}` : 'Offline'}
                    </span>
                  </div>
                  <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)', overflowWrap: 'anywhere' }}>
                    {otaSource}
                  </div>
                  {otaManifest && (
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>{otaManifest.notes}</div>
                  )}
                </div>

                {changelogs.map((c) => (
                  <div
                    key={c.id}
                    className="parry-surface"
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                      <div style={{ fontWeight: 600 }}>
                        v{c.version} · {c.title}
                      </div>
                      <div className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                        {c.date} · {c.published ? 'Published' : 'Draft'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="parry-btn"
                        style={{ height: 30, fontSize: 12 }}
                        onClick={async () => {
                          if (!c.id) return;
                          try {
                            await updateDoc(doc(getFirebaseDb(), 'changelogs', c.id), { published: !c.published });
                            await logAction('toggle_release', c.version, c.published ? 'Moved to draft' : 'Published');
                            void loadAll();
                          } catch (err) {
                            handleMutationError(err);
                          }
                        }}
                      >
                        {c.published ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        className="parry-btn parry-btn-danger"
                        style={{ height: 30, width: 30, padding: 0 }}
                        onClick={async () => {
                          if (!c.id) return;
                          try {
                            await deleteDoc(doc(getFirebaseDb(), 'changelogs', c.id));
                            await logAction('delete_release', c.version, c.title);
                            void loadAll();
                          } catch (err) {
                            handleMutationError(err);
                          }
                        }}
                        aria-label="Delete release"
                      >
                        <IconTrash size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </aside>
            </div>

            {/* VIP Access Invites */}
            <section className="parry-surface parry-admin-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontWeight: 600, fontSize: 16 }}>{tr('adminTabVip')}</div>
              <form onSubmit={handleCreateVip} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <input
                  type="text"
                  className="parry-input"
                  style={{ flex: '0 1 190px', minWidth: 140 }}
                  placeholder="Code (optional)"
                  value={newVipCode}
                  onChange={(e) => setNewVipCode(e.target.value)}
                />
                <input
                  type="text"
                  className="parry-input"
                  style={{ flex: '1 1 200px', minWidth: 0 }}
                  placeholder="Recipient note"
                  value={newVipNote}
                  onChange={(e) => setNewVipNote(e.target.value)}
                />
                <button type="submit" className="parry-btn parry-btn-primary">
                  <IconPlus size={14} />
                  <span>Create invite</span>
                </button>
              </form>
              {vipLinks.map((v) => (
                <div
                  key={v.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: 'var(--s-low)',
                  }}
                >
                  <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <span className="tabular" style={{ fontWeight: 600 }}>
                      {v.code}
                    </span>{' '}
                    · <span style={{ color: 'var(--ink-2)' }}>{v.note}</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                    <span className={`parry-badge ${v.revoked ? 'parry-badge-danger' : 'parry-badge-active'}`}>
                      {v.revoked ? 'Revoked' : `${v.uses}/${v.maxUses}`}
                    </span>
                    <button
                      type="button"
                      className="parry-btn"
                      style={{ height: 30, fontSize: 12, padding: '0 10px' }}
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(v.code);
                          setCopiedVipCode(v.code);
                          window.setTimeout(() => setCopiedVipCode(null), 1800);
                        } catch {
                          // ignore
                        }
                      }}
                    >
                      {copiedVipCode === v.code ? <IconCheck size={12} /> : <IconCopy size={12} />}
                      <span>{copiedVipCode === v.code ? tr('supportCopied') : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      className="parry-btn"
                      style={{ height: 30, fontSize: 12 }}
                      onClick={async () => {
                        try {
                          await updateDoc(doc(getFirebaseDb(), 'vip_links', v.id), { revoked: !v.revoked });
                          await logAction(v.revoked ? 'restore_vip' : 'revoke_vip', v.code, v.note);
                          void loadAll();
                        } catch (err) {
                          handleMutationError(err);
                        }
                      }}
                    >
                      {v.revoked ? 'Restore' : 'Revoke'}
                    </button>
                  </div>
                </div>
              ))}
            </section>
          </motion.div>
        )}

        {/* 5. SUPPORT INBOX */}
        {section === 'inbox' && (
          <motion.section
            key="inbox"
            variants={PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            transition={SPRING_DEFAULT}
            className="parry-surface parry-admin-card"
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
                {tr('adminInbox')}
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <select
                  className="parry-select"
                  style={{ flex: '1 1 155px', minWidth: 145, minHeight: 34 }}
                  value={ticketPlatform}
                  onChange={(e) => setTicketPlatform(e.target.value as 'all' | FeedbackPlatform)}
                >
                  <option value="all">All platforms</option>
                  <option value="windows_11">Windows 11</option>
                  <option value="windows_10">Windows 10</option>
                  <option value="browser_extension">Browser Extension</option>
                  <option value="web_portal">Web Account</option>
                </select>
                <select
                  className="parry-select"
                  style={{ flex: '1 1 140px', minWidth: 130, minHeight: 34 }}
                  value={ticketStatus}
                  onChange={(e) => setTicketStatus(e.target.value as 'all' | FeedbackTicket['status'])}
                >
                  <option value="all">All statuses</option>
                  <option value="open">Open</option>
                  <option value="in_review">In review</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            {filteredTickets.length === 0 ? (
              <div style={{ fontSize: 13.5, color: 'var(--ink-2)', padding: 12 }}>
                No support messages match these filters.
              </div>
            ) : (
              filteredTickets.map((tk) => (
                <SupportTicketCard
                  key={tk.id || `${tk.email}-${tk.createdAt}`}
                  ticket={tk}
                  replyDraft={tk.id ? replyDrafts[tk.id] ?? tk.adminNote ?? '' : ''}
                  saving={Boolean(tk.id && savingTicketId === tk.id)}
                  tr={tr}
                  onReplyChange={(value) => {
                    if (!tk.id) return;
                    setReplyDrafts((prev) => ({ ...prev, [tk.id!]: value }));
                  }}
                  onSaveStatus={(status) => void handleSaveTicket(tk, status)}
                />
              ))
            )}
          </motion.section>
        )}

        {/* 6. LIVE PLATFORM CONTROLS */}
        {section === 'controls' && (
          <motion.section
            key="controls"
            variants={PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            transition={SPRING_DEFAULT}
            className="parry-surface parry-admin-card"
            style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
                  {tr('adminControls')}
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-2)' }}>
                  Changes apply right away across parry-focus.web.app and are saved in the Activity Log.
                </p>
              </div>
              {cfgSavedMsg && <span className="parry-badge parry-badge-active">{cfgSavedMsg}</span>}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {[
                {
                  key: 'announcementEnabled' as const,
                  title: 'Site Announcement Banner',
                  desc: 'Show a calm top notice across public pages.',
                },
                {
                  key: 'allowSignups' as const,
                  title: 'Allow New Sign-Ups',
                  desc: 'Let new members create an account on the website.',
                },
                {
                  key: 'regionalPricingEnabled' as const,
                  title: 'Fair Regional Pricing',
                  desc: 'Apply local pricing adjustments automatically on Pricing.',
                },
                {
                  key: 'downloadsEnabled' as const,
                  title: 'Public Installer Downloads',
                  desc: 'Keep Windows installers available on the home page.',
                },
                {
                  key: 'maintenanceMode' as const,
                  title: 'Maintenance Notice Mode',
                  desc: 'Display a polite maintenance notice across the website.',
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="parry-surface-low"
                  style={{
                    padding: 16,
                    borderRadius: 14,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{item.title}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{item.desc}</div>
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.94 }}
                    type="button"
                    role="switch"
                    aria-checked={runtimeCfg[item.key]}
                    aria-label={item.title}
                    data-checked={runtimeCfg[item.key]}
                    className="parry-switch"
                    onClick={() => void handleSaveRuntimeConfig({ ...runtimeCfg, [item.key]: !runtimeCfg[item.key] })}
                  >
                    <span className="parry-switch-thumb" />
                  </motion.button>
                </div>
              ))}
            </div>

            <div className="parry-surface-low" style={{ padding: 18, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                  Announcement Banner Text
                </label>
                <input
                  type="text"
                  className="parry-input"
                  placeholder="e.g. PARRY v0.4.0 for Windows is now available."
                  value={runtimeCfg.announcementText}
                  onChange={(e) => setRuntimeCfg({ ...runtimeCfg, announcementText: e.target.value })}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                  Maintenance Notice Message
                </label>
                <input
                  type="text"
                  className="parry-input"
                  value={runtimeCfg.maintenanceNote}
                  onChange={(e) => setRuntimeCfg({ ...runtimeCfg, maintenanceNote: e.target.value })}
                />
              </div>
              <motion.button
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                type="button"
                className="parry-btn parry-btn-primary"
                style={{ width: 'fit-content' }}
                onClick={() => void handleSaveRuntimeConfig(runtimeCfg)}
              >
                Save messages
              </motion.button>
            </div>
          </motion.section>
        )}

        {/* 7. DATA & ACTIVITY LOG */}
        {section === 'data' && (
          <motion.div
            key="data"
            variants={PAGE_VARIANTS}
            initial="initial"
            animate="animate"
            transition={SPRING_DEFAULT}
          >
            <DatabaseManager
              dbDocs={dbDocs}
              logs={logs}
              permissionDeniedCols={permissionDeniedCols}
              userUid={user.uid}
              t={tr}
              onSaveDocument={async (col, docId, parsed) => {
                try {
                  await setDoc(doc(getFirebaseDb(), col, docId), parsed);
                  await logAction('edit_document', `${col}/${docId}`, 'Saved edited JSON');
                  await loadAll();
                } catch (err) {
                  handleMutationError(err);
                  throw err;
                }
              }}
              onDeleteDocument={async (col, docId) => {
                try {
                  await deleteDoc(doc(getFirebaseDb(), col, docId));
                  await logAction('delete_document', `${col}/${docId}`, 'Deleted record');
                  await loadAll();
                } catch (err) {
                  handleMutationError(err);
                  throw err;
                }
              }}
            />
          </motion.div>
        )}
        </AnimatePresence>
      </div>

      {/* Slide-Over Member Profile Drawer */}
      <MemberDrawer
        member={inspectedEntry?.member ?? null}
        screening={inspectedEntry?.screening ?? null}
        t={tr}
        onClose={() => setInspectedUid(null)}
        onChangePlan={handleChangePlan}
        onTogglePause={handleTogglePause}
        onSaveNote={handleSaveNote}
      />

      {/* Global Ctrl+K Command Palette */}
      <CommandPalette
        open={cmdOpen}
        members={members}
        t={tr}
        onClose={() => setCmdOpen(false)}
        onJumpSection={(sec) => setSection(sec)}
        onSelectMember={(m) => {
          setSection('people');
          setInspectedUid(m.uid);
        }}
        onRefresh={() => {
          void loadAll();
          void loadOtaStatus();
        }}
      />
    </div>
  );
}
