import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  IconActivity,
  IconAlert,
  IconCheck,
  IconClose,
  IconLock,
  IconPlus,
  IconRefresh,
  IconShield,
  IconSliders,
  IconTelemetry,
  IconTrash,
  IconUser,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirebaseDb,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type AuditLogEntry,
  type ChangelogEntry,
  type FeedbackPlatform,
  type FeedbackTicket,
  type PlanTier,
  type TelemetryBatch,
  type TranslationKey,
  type User,
  type VipLink,
} from '@parry/shared';

interface AdminPageProps {
  user: User | null;
  isFounder: boolean;
  t: (key: TranslationKey) => string;
}

type AdminTab =
  | 'behavior'
  | 'changelog'
  | 'feedback'
  | 'users'
  | 'vip'
  | 'database'
  | 'audit';

type ExplorerCollection =
  | 'users'
  | 'feedback'
  | 'changelogs'
  | 'vip_links'
  | 'telemetry_batches'
  | 'user_entitlement_overrides'
  | 'admin_audit_logs';

interface UserRow {
  uid: string;
  email: string;
  plan: PlanTier;
  updatedAt: string;
}

interface RawDocRecord {
  id: string;
  data: Record<string, unknown>;
}

const PLAN_OPTIONS: Array<{ value: PlanTier; label: string }> = [
  { value: 'free', label: 'Free' },
  { value: 'pro_monthly', label: 'Pro Monthly' },
  { value: 'pro_yearly', label: 'Pro Yearly' },
  { value: 'lifetime_vip', label: 'Lifetime VIP' },
];

const PLATFORM_FILTERS: Array<{ value: 'all' | FeedbackPlatform; label: string }> = [
  { value: 'all', label: 'All platforms' },
  { value: 'windows_11', label: 'Windows 11' },
  { value: 'windows_10', label: 'Windows 10' },
  { value: 'browser_extension', label: 'Extension' },
  { value: 'web_portal', label: 'Web Portal' },
];

const STATUS_FILTERS: Array<{ value: 'all' | FeedbackTicket['status']; label: string }> = [
  { value: 'all', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'in_review', label: 'In review' },
  { value: 'resolved', label: 'Resolved' },
];

const EXPLORER_COLLECTIONS: Array<{ id: ExplorerCollection; label: string }> = [
  { id: 'users', label: 'users' },
  { id: 'feedback', label: 'feedback' },
  { id: 'changelogs', label: 'changelogs' },
  { id: 'vip_links', label: 'vip_links' },
  { id: 'telemetry_batches', label: 'telemetry_batches' },
  { id: 'user_entitlement_overrides', label: 'user_entitlement_overrides' },
  { id: 'admin_audit_logs', label: 'admin_audit_logs' },
];

const EMPTY_RAW_COLLECTIONS: Record<ExplorerCollection, RawDocRecord[]> = {
  users: [],
  feedback: [],
  changelogs: [],
  vip_links: [],
  telemetry_batches: [],
  user_entitlement_overrides: [],
  admin_audit_logs: [],
};

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatPlatformLabel(platform: FeedbackPlatform | string | undefined): string {
  switch (platform) {
    case 'windows_11':
      return 'Windows 11';
    case 'windows_10':
      return 'Windows 10';
    case 'browser_extension':
      return 'Extension';
    case 'web_portal':
      return 'Web Portal';
    default:
      return platform || 'Unknown';
  }
}

function statusBadgeClass(status: FeedbackTicket['status']): string {
  if (status === 'resolved') return 'parry-badge parry-badge-active';
  if (status === 'in_review') return 'parry-badge parry-badge-warn';
  return 'parry-badge parry-badge-accent';
}

export function AdminPage({ user, isFounder, t }: AdminPageProps) {
  const [tab, setTab] = useState<AdminTab>('behavior');
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const [users, setUsers] = useState<UserRow[]>([]);
  const [vipLinks, setVipLinks] = useState<VipLink[]>([]);
  const [tickets, setTickets] = useState<FeedbackTicket[]>([]);
  const [changelogs, setChangelogs] = useState<ChangelogEntry[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [batches, setBatches] = useState<TelemetryBatch[]>([]);
  const [rawCollections, setRawCollections] =
    useState<Record<ExplorerCollection, RawDocRecord[]>>(EMPTY_RAW_COLLECTIONS);

  // Behavior & Heatmaps state
  const [selectedRoute, setSelectedRoute] = useState<string>('all');

  // Changelog Publisher state
  const [clVersion, setClVersion] = useState('');
  const [clTitle, setClTitle] = useState('');
  const [clDate, setClDate] = useState(todayIsoDate());
  const [clChannel, setClChannel] = useState<'stable' | 'beta'>('stable');
  const [clPlatforms, setClPlatforms] = useState('Windows 11, Web Portal, Extension');
  const [clSummary, setClSummary] = useState('');
  const [clHighlights, setClHighlights] = useState('');
  const [clPublished, setClPublished] = useState(true);
  const [clBusy, setClBusy] = useState(false);

  // Support Inbox state
  const [ticketPlatformFilter, setTicketPlatformFilter] = useState<'all' | FeedbackPlatform>('all');
  const [ticketStatusFilter, setTicketStatusFilter] = useState<'all' | FeedbackTicket['status']>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingTicketId, setSavingTicketId] = useState<string | null>(null);

  // Users & VIP state
  const [userSearch, setUserSearch] = useState('');
  const [newVipCode, setNewVipCode] = useState('');
  const [newVipNote, setNewVipNote] = useState('');
  const [newVipMaxUses, setNewVipMaxUses] = useState('1');

  // Database Explorer state
  const [explorerCollection, setExplorerCollection] = useState<ExplorerCollection>('users');
  const [explorerSearch, setExplorerSearch] = useState('');
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);

  const loadAll = async () => {
    if (!isFounder || !user) return;
    setLoading(true);
    const db = getFirebaseDb();
    try {
      const results = await Promise.allSettled([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'vip_links'), limit(100))),
        getDocs(query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'changelogs'), orderBy('date', 'desc'), limit(100))),
        getDocs(query(collection(db, 'admin_audit_logs'), orderBy('timestamp', 'desc'), limit(100))),
        getDocs(query(collection(db, 'telemetry_batches'), orderBy('createdAt', 'desc'), limit(120))),
        getDocs(query(collection(db, 'user_entitlement_overrides'), limit(100))),
      ]);

      const toRaw = (idx: number): RawDocRecord[] => {
        const res = results[idx];
        if (res.status !== 'fulfilled') return [];
        return res.value.docs.map((d) => ({
          id: d.id,
          data: d.data() as Record<string, unknown>,
        }));
      };

      const usersRaw = toRaw(0);
      const vipRaw = toRaw(1);
      const feedbackRaw = toRaw(2);
      const changelogsRaw = toRaw(3);
      const auditRaw = toRaw(4);
      const telemetryRaw = toRaw(5);
      const overridesRaw = toRaw(6);

      setRawCollections({
        users: usersRaw,
        vip_links: vipRaw,
        feedback: feedbackRaw,
        changelogs: changelogsRaw,
        admin_audit_logs: auditRaw,
        telemetry_batches: telemetryRaw,
        user_entitlement_overrides: overridesRaw,
      });

      setUsers(
        usersRaw.map((d) => ({
          uid: d.id,
          email: String(d.data.email || '—'),
          plan: (d.data.plan as PlanTier) || 'free',
          updatedAt: String(d.data.updatedAt || ''),
        })),
      );
      setVipLinks(
        vipRaw.map((d) => ({
          id: d.id,
          ...(d.data as unknown as Omit<VipLink, 'id'>),
        })),
      );
      const loadedTickets = feedbackRaw.map((d) => ({
        id: d.id,
        ...(d.data as unknown as Omit<FeedbackTicket, 'id'>),
      }));
      setTickets(loadedTickets);
      setReplyDrafts((prev) => {
        const next = { ...prev };
        loadedTickets.forEach((tk) => {
          if (tk.id && next[tk.id] === undefined) {
            next[tk.id] = tk.adminNote ?? '';
          }
        });
        return next;
      });
      setChangelogs(
        changelogsRaw.map((d) => ({
          id: d.id,
          ...(d.data as unknown as Omit<ChangelogEntry, 'id'>),
        })),
      );
      setLogs(
        auditRaw.map((d) => ({
          id: d.id,
          ...(d.data as unknown as Omit<AuditLogEntry, 'id'>),
        })),
      );
      setBatches(
        telemetryRaw.map((d) => ({
          id: d.id,
          ...(d.data as unknown as Omit<TelemetryBatch, 'id'>),
        })),
      );
    } catch {
      setNotice({ tone: 'err', text: 'Failed to refresh one or more Firestore collections.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isFounder && user) {
      void loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFounder, user]);

  // Aggregate real telemetry from /telemetry_batches
  const analytics = useMemo(() => {
    const allEvents = batches.flatMap((b) =>
      (b.events ?? []).map((ev) => ({ ...ev, batchSessionId: b.sessionId })),
    );
    const routes = Array.from(new Set(allEvents.map((e) => e.route))).sort();
    const filteredEvents =
      selectedRoute === 'all'
        ? allEvents
        : allEvents.filter((e) => e.route === selectedRoute);

    // 10x10 normalized click & hover attention grid
    const grid = Array.from({ length: 100 }, () => 0);
    filteredEvents.forEach((ev) => {
      if ((ev.type === 'click' || ev.type === 'hover') && ev.x !== undefined && ev.y !== undefined) {
        const col = Math.min(9, Math.max(0, Math.floor(ev.x / 10)));
        const row = Math.min(9, Math.max(0, Math.floor(ev.y / 10)));
        grid[row * 10 + col] += ev.type === 'click' ? 3 : 1;
      }
    });
    const maxHeat = Math.max(1, ...grid);

    // Conversion & Onboarding Funnel counts
    const funnelSteps = [
      'visit',
      'pricing',
      'download',
      'walkthrough_step',
      'session_start',
      'session_complete',
    ];
    const funnel = funnelSteps.map((step) => {
      const uniqueSessions = new Set(
        allEvents.filter((e) => e.type === 'funnel' && e.step === step).map((e) => e.batchSessionId),
      );
      return { step, count: uniqueSessions.size };
    });
    const maxFunnel = Math.max(1, ...funnel.map((f) => f.count));

    // Rage-click & Error Hotspots
    const hotspots = allEvents
      .filter((e) => e.type === 'rage_click' || e.type === 'error')
      .slice(0, 20);

    // Active Sessions / OS / Region / Accent breakdowns
    const countBy = (getter: (b: TelemetryBatch) => string) => {
      const m = new Map<string, number>();
      batches.forEach((b) => {
        const k = getter(b) || 'Unknown';
        m.set(k, (m.get(k) ?? 0) + 1);
      });
      return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
    };

    const uniqueSessions = new Set(batches.map((b) => b.sessionId)).size;

    return {
      routes,
      filteredEventCount: filteredEvents.length,
      grid,
      maxHeat,
      funnel,
      maxFunnel,
      hotspots,
      uniqueSessions,
      byOs: countBy((b) => b.os),
      byRegion: countBy((b) => b.region),
      byAccent: countBy((b) => b.accent),
    };
  }, [batches, selectedRoute]);

  const kpis = useMemo(() => {
    const openTickets = tickets.filter((tk) => tk.status === 'open').length;
    const inReviewTickets = tickets.filter((tk) => tk.status === 'in_review').length;
    const publishedReleases = changelogs.filter((c) => c.published).length;
    const activeVipLinks = vipLinks.filter((v) => !v.revoked && v.uses < v.maxUses).length;
    return {
      usersCount: users.length,
      openTickets,
      inReviewTickets,
      activeSessions: analytics.uniqueSessions,
      publishedReleases,
      totalReleases: changelogs.length,
      activeVipLinks,
    };
  }, [users, tickets, analytics.uniqueSessions, changelogs, vipLinks]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((tk) => {
      const okPlatform =
        ticketPlatformFilter === 'all' || tk.platform === ticketPlatformFilter;
      const okStatus = ticketStatusFilter === 'all' || tk.status === ticketStatusFilter;
      return okPlatform && okStatus;
    });
  }, [tickets, ticketPlatformFilter, ticketStatusFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.email.toLowerCase().includes(q) || u.uid.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  const explorerDocs = useMemo(() => {
    const docs = rawCollections[explorerCollection] ?? [];
    const q = explorerSearch.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter(
      (d) =>
        d.id.toLowerCase().includes(q) ||
        JSON.stringify(d.data).toLowerCase().includes(q),
    );
  }, [rawCollections, explorerCollection, explorerSearch]);

  const activeExplorerDoc = useMemo(() => {
    if (explorerDocs.length === 0) return null;
    if (selectedDocId) {
      const found = explorerDocs.find((d) => d.id === selectedDocId);
      if (found) return found;
    }
    return explorerDocs[0];
  }, [explorerDocs, selectedDocId]);

  if (!user || !isFounder) {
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
          {t('adminLockedTitle')}
        </h1>
        <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 14 }}>
          {t('adminLockedDesc')}
        </p>
      </div>
    );
  }

  const logAction = async (action: string, target: string, detail: string) => {
    const db = getFirebaseDb();
    await addDoc(collection(db, 'admin_audit_logs'), {
      actorUid: user.uid,
      action,
      target,
      detail,
      timestamp: new Date().toISOString(),
    });
  };

  const handleCreateChangelog = async (e: FormEvent) => {
    e.preventDefault();
    const version = clVersion.trim();
    const title = clTitle.trim();
    const summary = clSummary.trim();
    if (!version || !title || !summary) return;

    setClBusy(true);
    setNotice(null);
    try {
      const platforms = clPlatforms
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      const highlights = clHighlights
        .split('\n')
        .map((h) => h.trim())
        .filter(Boolean);

      const entry: Omit<ChangelogEntry, 'id'> = {
        version,
        title,
        date: clDate || todayIsoDate(),
        channel: clChannel,
        platforms: platforms.length > 0 ? platforms : ['Windows 11'],
        summary,
        highlights,
        published: clPublished,
      };

      const db = getFirebaseDb();
      const ref = await addDoc(collection(db, 'changelogs'), entry);
      await logAction(
        'create_changelog',
        ref.id,
        `Created v${version} (${clChannel}, ${clPublished ? 'published' : 'draft'})`,
      );
      setClVersion('');
      setClTitle('');
      setClSummary('');
      setClHighlights('');
      setNotice({ tone: 'ok', text: `Release v${version} saved to /changelogs.` });
      await loadAll();
    } catch {
      setNotice({ tone: 'err', text: 'Unable to publish release entry.' });
    } finally {
      setClBusy(false);
    }
  };

  const handleToggleChangelogPublished = async (entry: ChangelogEntry) => {
    if (!entry.id) return;
    setNotice(null);
    try {
      const nextPublished = !entry.published;
      const db = getFirebaseDb();
      await updateDoc(doc(db, 'changelogs', entry.id), { published: nextPublished });
      await logAction(
        'toggle_changelog',
        entry.id,
        `Marked v${entry.version} as ${nextPublished ? 'published' : 'draft'}`,
      );
      setNotice({
        tone: 'ok',
        text: `v${entry.version} is now ${nextPublished ? 'published' : 'draft'}.`,
      });
      await loadAll();
    } catch {
      setNotice({ tone: 'err', text: 'Unable to update release publish state.' });
    }
  };

  const handleDeleteChangelog = async (entry: ChangelogEntry) => {
    if (!entry.id) return;
    setNotice(null);
    try {
      const db = getFirebaseDb();
      await deleteDoc(doc(db, 'changelogs', entry.id));
      await logAction('delete_changelog', entry.id, `Deleted release v${entry.version}`);
      setNotice({ tone: 'ok', text: `Deleted release v${entry.version}.` });
      await loadAll();
    } catch {
      setNotice({ tone: 'err', text: 'Unable to delete release entry.' });
    }
  };

  const handleTicketStatus = async (id: string, status: FeedbackTicket['status']) => {
    setSavingTicketId(id);
    setNotice(null);
    try {
      const db = getFirebaseDb();
      await updateDoc(doc(db, 'feedback', id), { status });
      await logAction('update_ticket', id, `Marked ${status}`);
      setNotice({ tone: 'ok', text: `Ticket ${id.slice(0, 8)} marked ${status}.` });
      await loadAll();
    } catch {
      setNotice({ tone: 'err', text: 'Unable to update ticket status.' });
    } finally {
      setSavingTicketId(null);
    }
  };

  const handleSaveTicketReply = async (id: string) => {
    setSavingTicketId(id);
    setNotice(null);
    try {
      const adminNote = (replyDrafts[id] ?? '').trim();
      const db = getFirebaseDb();
      await updateDoc(doc(db, 'feedback', id), { adminNote });
      await logAction('reply_ticket', id, adminNote ? 'Updated team reply' : 'Cleared team reply');
      setNotice({ tone: 'ok', text: `Saved team reply for ticket ${id.slice(0, 8)}.` });
      await loadAll();
    } catch {
      setNotice({ tone: 'err', text: 'Unable to save team reply.' });
    } finally {
      setSavingTicketId(null);
    }
  };

  const handleSetUserPlan = async (uid: string, plan: PlanTier) => {
    setNotice(null);
    try {
      const db = getFirebaseDb();
      const now = new Date().toISOString();
      await setDoc(doc(db, 'user_entitlement_overrides', uid), { plan, updatedAt: now }, { merge: true });
      await setDoc(doc(db, 'users', uid), { plan, updatedAt: now }, { merge: true });
      await logAction('override_plan', uid, `Set plan to ${plan}`);
      setNotice({ tone: 'ok', text: `Updated user ${uid.slice(0, 10)} to ${plan}.` });
      await loadAll();
    } catch {
      setNotice({ tone: 'err', text: 'Unable to update user plan.' });
    }
  };

  const handleCreateVip = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    try {
      const code = (
        newVipCode.trim() || `VIP-${Math.random().toString(36).slice(2, 8)}`
      ).toUpperCase();
      const parsedUses = Math.max(1, Number.parseInt(newVipMaxUses, 10) || 1);
      const db = getFirebaseDb();
      await setDoc(doc(db, 'vip_links', code), {
        code,
        tier: 'lifetime_vip' as PlanTier,
        maxUses: parsedUses,
        uses: 0,
        revoked: false,
        note: newVipNote.trim() || 'Founder grant',
        createdAt: new Date().toISOString(),
        createdBy: user.uid,
      });
      await logAction('create_vip', code, `${newVipNote.trim() || 'Lifetime VIP link'} (max ${parsedUses})`);
      setNewVipCode('');
      setNewVipNote('');
      setNewVipMaxUses('1');
      setNotice({ tone: 'ok', text: `Created VIP link ${code}.` });
      await loadAll();
    } catch {
      setNotice({ tone: 'err', text: 'Unable to create VIP link.' });
    }
  };

  const handleToggleRevokeVip = async (vip: VipLink) => {
    setNotice(null);
    try {
      const nextRevoked = !vip.revoked;
      const db = getFirebaseDb();
      await updateDoc(doc(db, 'vip_links', vip.id), { revoked: nextRevoked });
      await logAction(
        nextRevoked ? 'revoke_vip' : 'restore_vip',
        vip.code,
        nextRevoked ? 'Revoked VIP link' : 'Restored VIP link',
      );
      setNotice({
        tone: 'ok',
        text: `${vip.code} ${nextRevoked ? 'revoked' : 'restored'}.`,
      });
      await loadAll();
    } catch {
      setNotice({ tone: 'err', text: 'Unable to update VIP link state.' });
    }
  };

  const handleCopyJson = async () => {
    if (!activeExplorerDoc) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify({ id: activeExplorerDoc.id, ...activeExplorerDoc.data }, null, 2),
      );
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const tabs: Array<[AdminTab, string]> = [
    ['behavior', t('adminTabBehavior')],
    ['changelog', 'Changelog Publisher'],
    ['feedback', t('adminTabFeedback')],
    ['users', t('adminTabUsers')],
    ['vip', t('adminTabVip')],
    ['database', 'Database Explorer'],
    ['audit', t('adminTabAudit')],
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="parry-enter">
      {/* Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 className="display-tight" style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>
              {t('adminTitle')}
            </h1>
            <span className="parry-badge parry-badge-active">
              <IconShield size={12} />
              FOUNDER
            </span>
          </div>
          <span style={{ fontSize: 13, color: 'var(--ink-2)' }}>
            Live Firestore operations, telemetry diagnostics, releases, and database inspection.
          </span>
        </div>

        <button
          type="button"
          className="parry-btn"
          disabled={loading}
          onClick={() => void loadAll()}
        >
          <IconRefresh size={14} />
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      {notice && (
        <div
          className="parry-surface-low"
          style={{
            padding: '10px 14px',
            borderRadius: 12,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            borderColor:
              notice.tone === 'err' ? 'var(--status-danger)' : 'var(--status-active)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            {notice.tone === 'err' ? <IconAlert size={14} /> : <IconCheck size={14} />}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            style={{ height: 28, padding: '0 8px' }}
            onClick={() => setNotice(null)}
            aria-label="Dismiss notice"
          >
            <IconClose size={14} />
          </button>
        </div>
      )}

      {/* Live KPI Summary Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
          gap: 12,
        }}
      >
        {[
          {
            label: 'Users',
            value: kpis.usersCount,
            sub: 'Firestore profiles',
            icon: <IconUser size={15} />,
          },
          {
            label: 'Open Support Tickets',
            value: kpis.openTickets,
            sub: `${kpis.inReviewTickets} in review`,
            icon: <IconAlert size={15} />,
          },
          {
            label: 'Active Telemetry Sessions',
            value: kpis.activeSessions,
            sub: `${batches.length} batches`,
            icon: <IconActivity size={15} />,
          },
          {
            label: 'Published Releases',
            value: kpis.publishedReleases,
            sub: `${kpis.totalReleases} total entries`,
            icon: <IconTelemetry size={15} />,
          },
          {
            label: 'Active VIP Links',
            value: kpis.activeVipLinks,
            sub: `${vipLinks.length} issued`,
            icon: <IconShield size={15} />,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="parry-surface"
            style={{
              padding: '14px 16px',
              borderRadius: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                color: 'var(--ink-2)',
                fontSize: 12,
                fontWeight: 500,
              }}
            >
              <span>{card.label}</span>
              {card.icon}
            </div>
            <div className="display-tight tabular" style={{ fontSize: 26, fontWeight: 700 }}>
              {card.value}
            </div>
            <div style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Navigation Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`parry-btn ${tab === id ? 'parry-btn-primary' : ''}`}
            style={{ height: 36, padding: '0 14px', fontSize: 13 }}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. Behavior & Heatmaps Tab */}
      {tab === 'behavior' && (
        <div className="parry-grid-12">
          <section
            className="parry-surface col-span-7"
            style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                <IconActivity size={16} />
                <span>Click & Attention Heatmap</span>
                <span className="parry-badge tabular" style={{ fontSize: 11 }}>
                  {analytics.filteredEventCount} events
                </span>
              </div>
              <select
                className="parry-select"
                style={{ width: 190, minHeight: 34 }}
                value={selectedRoute}
                onChange={(e) => setSelectedRoute(e.target.value)}
                aria-label="Filter heatmap route"
              >
                <option value="all">All routes</option>
                {analytics.routes.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(10, minmax(0, 1fr))',
                gap: 4,
              }}
            >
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
                  <div
                    key={idx}
                    title={`Zone (${(idx % 10) * 10}%, ${Math.floor(idx / 10) * 10}%): ${val} weight`}
                    style={{
                      aspectRatio: '16 / 10',
                      borderRadius: 6,
                      backgroundColor: bg,
                      border: '1px solid var(--hairline)',
                    }}
                  />
                );
              })}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 11.5,
                color: 'var(--ink-2)',
              }}
            >
              <span>10x10 normalized viewport grid (click 3x, hover 1x)</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>Low</span>
                <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: 'var(--s-low)', border: '1px solid var(--hairline)' }} />
                <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: 'var(--accent-tonal)' }} />
                <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: 'var(--accent)' }} />
                <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: 'var(--status-danger)' }} />
                <span>Hot</span>
              </div>
            </div>

            {/* Conversion & Onboarding Funnel */}
            <div
              style={{
                paddingTop: 14,
                borderTop: '1px solid var(--hairline)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                Conversion & Onboarding Funnel
              </div>
              {analytics.funnel.map((row) => {
                const pct = Math.round((row.count / analytics.maxFunnel) * 100);
                return (
                  <div
                    key={row.step}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12.5 }}
                  >
                    <span style={{ width: 136, color: 'var(--ink-2)' }}>{row.step}</span>
                    <div
                      style={{
                        flex: 1,
                        height: 10,
                        borderRadius: 9999,
                        backgroundColor: 'var(--s-low)',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          height: '100%',
                          width: `${pct}%`,
                          backgroundColor: 'var(--accent)',
                          borderRadius: 9999,
                        }}
                      />
                    </div>
                    <span className="tabular" style={{ width: 70, textAlign: 'right' }}>
                      {row.count} ({pct}%)
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <aside
            className="parry-surface-low col-span-5"
            style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600 }}>Active Telemetry Sessions</span>
              <span className="parry-badge parry-badge-accent tabular">
                {analytics.uniqueSessions}
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>OS</div>
                {analytics.byOs.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>No data</div>
                ) : (
                  analytics.byOs.slice(0, 4).map(([k, v]) => (
                    <div
                      key={k}
                      style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}
                    >
                      <span>{k}</span>
                      <span className="tabular">{v}</span>
                    </div>
                  ))
                )}
              </div>
              <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>Accent</div>
                {analytics.byAccent.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>No data</div>
                ) : (
                  analytics.byAccent.slice(0, 4).map(([k, v]) => (
                    <div
                      key={k}
                      style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}
                    >
                      <span>{k}</span>
                      <span className="tabular">{v}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
              <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>
                Top Regions
              </div>
              {analytics.byRegion.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>No data</div>
              ) : (
                analytics.byRegion.slice(0, 4).map(([k, v]) => (
                  <div
                    key={k}
                    style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}
                  >
                    <span>{k}</span>
                    <span className="tabular">{v}</span>
                  </div>
                ))
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13 }}>
                <IconAlert size={14} />
                <span>Rage-Click & Error Hotspots</span>
              </div>
              {analytics.hotspots.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                  No rage-clicks or runtime errors recorded.
                </div>
              ) : (
                analytics.hotspots.slice(0, 6).map((h, i) => (
                  <div
                    key={i}
                    className="parry-surface"
                    style={{ padding: 10, borderRadius: 10, fontSize: 12 }}
                  >
                    <span
                      className={`parry-badge ${
                        h.type === 'error' ? 'parry-badge-danger' : 'parry-badge-warn'
                      }`}
                    >
                      {h.type}
                    </span>{' '}
                    <span className="tabular">{h.route}</span> ·{' '}
                    {h.label || h.trackId || `${h.x}%, ${h.y}%`}
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {/* 2. Changelog Publisher Tab */}
      {tab === 'changelog' && (
        <div className="parry-grid-12">
          <section
            className="parry-surface col-span-5"
            style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div style={{ fontWeight: 600, fontSize: 15 }}>Publish New Release</div>
            <form
              onSubmit={handleCreateChangelog}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-2)' }}>
                  Version
                  <input
                    type="text"
                    required
                    className="parry-input"
                    placeholder="0.2.0"
                    value={clVersion}
                    onChange={(e) => setClVersion(e.target.value)}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-2)' }}>
                  Release Date
                  <input
                    type="date"
                    required
                    className="parry-input"
                    value={clDate}
                    onChange={(e) => setClDate(e.target.value)}
                  />
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-2)' }}>
                Title
                <input
                  type="text"
                  required
                  className="parry-input"
                  placeholder="Monotonic Session Guard & Console Upgrade"
                  value={clTitle}
                  onChange={(e) => setClTitle(e.target.value)}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: 10 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-2)' }}>
                  Channel
                  <select
                    className="parry-select"
                    value={clChannel}
                    onChange={(e) => setClChannel(e.target.value as 'stable' | 'beta')}
                  >
                    <option value="stable">stable</option>
                    <option value="beta">beta</option>
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-2)' }}>
                  Platforms (comma-separated)
                  <input
                    type="text"
                    className="parry-input"
                    placeholder="Windows 11, Web Portal, Extension"
                    value={clPlatforms}
                    onChange={(e) => setClPlatforms(e.target.value)}
                  />
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-2)' }}>
                Summary
                <textarea
                  required
                  className="parry-textarea"
                  placeholder="Concise overview of what shipped in this release."
                  value={clSummary}
                  onChange={(e) => setClSummary(e.target.value)}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--ink-2)' }}>
                Highlights (one per line)
                <textarea
                  className="parry-textarea"
                  placeholder={'Added monotonic clock guard\nImproved support triage filters'}
                  value={clHighlights}
                  onChange={(e) => setClHighlights(e.target.value)}
                />
              </label>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  color: 'var(--ink)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={clPublished}
                  onChange={(e) => setClPublished(e.target.checked)}
                />
                <span>Publish immediately on public /changelog</span>
              </label>

              <button
                type="submit"
                className="parry-btn parry-btn-primary"
                disabled={clBusy}
              >
                <IconPlus size={14} />
                {clBusy ? 'Saving...' : 'Create Release'}
              </button>
            </form>
          </section>

          <section
            className="parry-surface col-span-7"
            style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: 15 }}>Firestore /changelogs</span>
              <span className="parry-badge tabular">{changelogs.length} entries</span>
            </div>

            {changelogs.length === 0 ? (
              <div style={{ color: 'var(--ink-2)', fontSize: 13 }}>
                No changelog entries found in Firestore yet.
              </div>
            ) : (
              changelogs.map((entry) => (
                <div
                  key={entry.id ?? entry.version}
                  style={{
                    padding: 16,
                    borderRadius: 14,
                    backgroundColor: 'var(--s-low)',
                    border: '1px solid var(--hairline)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                      <span className="tabular" style={{ fontWeight: 700, fontSize: 14 }}>
                        v{entry.version}
                      </span>
                      <span style={{ fontWeight: 600, fontSize: 14 }}>{entry.title}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        className={`parry-badge ${
                          entry.channel === 'beta' ? 'parry-badge-warn' : 'parry-badge-accent'
                        }`}
                      >
                        {entry.channel}
                      </span>
                      <span
                        className={`parry-badge ${
                          entry.published ? 'parry-badge-active' : ''
                        }`}
                      >
                        {entry.published ? 'Published' : 'Draft'}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--ink-2)' }}>
                    <span className="tabular">{entry.date}</span>
                    <span>·</span>
                    {(entry.platforms ?? []).map((p) => (
                      <span key={p} className="parry-badge" style={{ height: 22, fontSize: 11 }}>
                        {p}
                      </span>
                    ))}
                  </div>

                  <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{entry.summary}</div>

                  {entry.highlights && entry.highlights.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: 'var(--ink)' }}>
                      {entry.highlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, paddingTop: 4 }}>
                    <button
                      type="button"
                      className="parry-btn parry-btn-tonal"
                      style={{ height: 32, padding: '0 12px', fontSize: 12.5 }}
                      onClick={() => void handleToggleChangelogPublished(entry)}
                    >
                      {entry.published ? 'Move to Draft' : 'Publish'}
                    </button>
                    <button
                      type="button"
                      className="parry-btn parry-btn-danger"
                      style={{ height: 32, padding: '0 12px', fontSize: 12.5 }}
                      onClick={() => void handleDeleteChangelog(entry)}
                    >
                      <IconTrash size={13} />
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {/* 3. Support Inbox Tab */}
      {tab === 'feedback' && (
        <section
          className="parry-surface"
          style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <IconSliders size={15} />
              <span>Support Inbox</span>
              <span className="parry-badge tabular">
                {filteredTickets.length} / {tickets.length}
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <select
                className="parry-select"
                style={{ width: 170, minHeight: 34 }}
                value={ticketPlatformFilter}
                onChange={(e) =>
                  setTicketPlatformFilter(e.target.value as 'all' | FeedbackPlatform)
                }
                aria-label="Filter tickets by platform"
              >
                {PLATFORM_FILTERS.map((pf) => (
                  <option key={pf.value} value={pf.value}>
                    {pf.label}
                  </option>
                ))}
              </select>

              <select
                className="parry-select"
                style={{ width: 150, minHeight: 34 }}
                value={ticketStatusFilter}
                onChange={(e) =>
                  setTicketStatusFilter(e.target.value as 'all' | FeedbackTicket['status'])
                }
                aria-label="Filter tickets by status"
              >
                {STATUS_FILTERS.map((sf) => (
                  <option key={sf.value} value={sf.value}>
                    {sf.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredTickets.length === 0 ? (
            <div style={{ color: 'var(--ink-2)', fontSize: 13 }}>
              No support tickets match the active filters.
            </div>
          ) : (
            filteredTickets.map((tk) => {
              const id = tk.id ?? '';
              const draft = id ? (replyDrafts[id] ?? tk.adminNote ?? '') : '';
              const busy = savingTicketId === id;
              return (
                <div
                  key={id || tk.createdAt}
                  style={{
                    padding: 16,
                    borderRadius: 14,
                    backgroundColor: 'var(--s-low)',
                    border: '1px solid var(--hairline)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                      <strong>{tk.subject}</strong>
                      <span className="parry-badge" style={{ height: 22, fontSize: 11 }}>
                        {formatPlatformLabel(tk.platform)}
                      </span>
                      {tk.category && (
                        <span className="parry-badge" style={{ height: 22, fontSize: 11 }}>
                          {tk.category}
                        </span>
                      )}
                      {tk.priority === 'high' && (
                        <span
                          className="parry-badge parry-badge-danger"
                          style={{ height: 22, fontSize: 11 }}
                        >
                          high priority
                        </span>
                      )}
                    </div>
                    <span className={statusBadgeClass(tk.status)}>{tk.status}</span>
                  </div>

                  <div style={{ fontSize: 13, color: 'var(--ink)' }}>{tk.message}</div>

                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 12,
                      fontSize: 12,
                      color: 'var(--ink-2)',
                    }}
                  >
                    <span>{tk.email}</span>
                    {tk.appVersion && <span className="tabular">v{tk.appVersion}</span>}
                    {tk.createdAt && <span className="tabular">{tk.createdAt.slice(0, 19)}</span>}
                  </div>

                  {id && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        paddingTop: 8,
                        borderTop: '1px solid var(--hairline)',
                      }}
                    >
                      <textarea
                        className="parry-textarea"
                        style={{ minHeight: 68, fontSize: 13 }}
                        placeholder="Add a team reply visible in the user's ticket history..."
                        value={draft}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [id]: e.target.value }))
                        }
                      />
                      <div
                        style={{
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <button
                          type="button"
                          className="parry-btn parry-btn-primary"
                          style={{ height: 32, padding: '0 14px', fontSize: 12.5 }}
                          disabled={busy}
                          onClick={() => void handleSaveTicketReply(id)}
                        >
                          <IconCheck size={13} />
                          Save Reply
                        </button>

                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {tk.status !== 'in_review' && (
                            <button
                              type="button"
                              className="parry-btn"
                              style={{ height: 32, padding: '0 12px', fontSize: 12.5 }}
                              disabled={busy}
                              onClick={() => void handleTicketStatus(id, 'in_review')}
                            >
                              Mark In Review
                            </button>
                          )}
                          {tk.status !== 'resolved' && (
                            <button
                              type="button"
                              className="parry-btn parry-btn-tonal"
                              style={{ height: 32, padding: '0 12px', fontSize: 12.5 }}
                              disabled={busy}
                              onClick={() => void handleTicketStatus(id, 'resolved')}
                            >
                              Mark Resolved
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      )}

      {/* 4. Users Tab */}
      {tab === 'users' && (
        <section
          className="parry-surface"
          style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
              <IconUser size={15} />
              <span>User Directory</span>
              <span className="parry-badge tabular">
                {filteredUsers.length} / {users.length}
              </span>
            </div>
            <input
              type="search"
              className="parry-input"
              style={{ maxWidth: 320, minHeight: 36 }}
              placeholder="Search by email or UID..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>

          {filteredUsers.length === 0 ? (
            <div style={{ color: 'var(--ink-2)', fontSize: 13 }}>No matching user profiles found.</div>
          ) : (
            filteredUsers.map((u) => (
              <div
                key={u.uid}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: 'var(--s-low)',
                  border: '1px solid var(--hairline)',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{u.email}</div>
                  <div className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                    {u.uid}
                    {u.updatedAt ? ` · updated ${u.updatedAt.slice(0, 10)}` : ''}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="parry-badge parry-badge-accent">{u.plan}</span>
                  <select
                    className="parry-select"
                    style={{ width: 155, minHeight: 34, fontSize: 12.5 }}
                    value={u.plan}
                    onChange={(e) => void handleSetUserPlan(u.uid, e.target.value as PlanTier)}
                    aria-label={`Plan for ${u.email}`}
                  >
                    {PLAN_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* 5. VIP Access Tab */}
      {tab === 'vip' && (
        <section
          className="parry-surface"
          style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          <form onSubmit={handleCreateVip} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <input
              type="text"
              className="parry-input"
              style={{ maxWidth: 200 }}
              placeholder="Code (optional)"
              value={newVipCode}
              onChange={(e) => setNewVipCode(e.target.value)}
            />
            <input
              type="text"
              className="parry-input"
              style={{ flex: 1, minWidth: 200 }}
              placeholder="Note (e.g. Launch partner grant)"
              value={newVipNote}
              onChange={(e) => setNewVipNote(e.target.value)}
            />
            <input
              type="number"
              min={1}
              max={500}
              className="parry-input"
              style={{ width: 110 }}
              placeholder="Max uses"
              value={newVipMaxUses}
              onChange={(e) => setNewVipMaxUses(e.target.value)}
              aria-label="Maximum uses"
            />
            <button type="submit" className="parry-btn parry-btn-primary">
              <IconPlus size={14} />
              Create VIP link
            </button>
          </form>

          {vipLinks.length === 0 ? (
            <div style={{ color: 'var(--ink-2)', fontSize: 13 }}>No VIP links created yet.</div>
          ) : (
            vipLinks.map((v) => {
              const exhausted = v.uses >= v.maxUses;
              return (
                <div
                  key={v.id}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: 12,
                    borderRadius: 12,
                    backgroundColor: 'var(--s-low)',
                    border: '1px solid var(--hairline)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="tabular" style={{ fontWeight: 600 }}>
                        {v.code}
                      </span>
                      <span
                        className={`parry-badge ${
                          v.revoked
                            ? 'parry-badge-danger'
                            : exhausted
                              ? 'parry-badge-warn'
                              : 'parry-badge-active'
                        }`}
                      >
                        {v.revoked ? 'Revoked' : exhausted ? 'Used' : 'Active'}
                      </span>
                    </div>
                    <span style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{v.note}</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="parry-badge tabular">
                      {v.uses}/{v.maxUses}
                    </span>
                    <button
                      type="button"
                      className={`parry-btn ${v.revoked ? 'parry-btn-tonal' : 'parry-btn-danger'}`}
                      style={{ height: 32, padding: '0 12px', fontSize: 12.5 }}
                      onClick={() => void handleToggleRevokeVip(v)}
                    >
                      {v.revoked ? 'Restore' : 'Revoke'}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </section>
      )}

      {/* 6. Database Explorer Tab */}
      {tab === 'database' && (
        <section
          className="parry-surface"
          style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ fontWeight: 600, fontSize: 15 }}>Firestore Database Explorer</div>
            <input
              type="search"
              className="parry-input"
              style={{ maxWidth: 300, minHeight: 36 }}
              placeholder={`Search in /${explorerCollection}...`}
              value={explorerSearch}
              onChange={(e) => {
                setExplorerSearch(e.target.value);
                setSelectedDocId(null);
              }}
            />
          </div>

          {/* 7 Collection Selector Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {EXPLORER_COLLECTIONS.map((col) => {
              const count = rawCollections[col.id]?.length ?? 0;
              const active = explorerCollection === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  className={`parry-btn ${active ? 'parry-btn-primary' : ''}`}
                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                  onClick={() => {
                    setExplorerCollection(col.id);
                    setSelectedDocId(null);
                    setExplorerSearch('');
                  }}
                >
                  <span className="tabular">{col.label}</span>
                  <span
                    className="tabular"
                    style={{
                      fontSize: 11,
                      padding: '1px 6px',
                      borderRadius: 9999,
                      backgroundColor: active ? 'rgba(255,255,255,0.18)' : 'var(--s-low)',
                    }}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="parry-grid-12">
            <div
              className="col-span-5"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                maxHeight: 460,
                overflowY: 'auto',
                paddingRight: 4,
              }}
            >
              {explorerDocs.length === 0 ? (
                <div
                  style={{
                    padding: 16,
                    borderRadius: 12,
                    backgroundColor: 'var(--s-low)',
                    color: 'var(--ink-2)',
                    fontSize: 13,
                  }}
                >
                  No documents in /{explorerCollection}.
                </div>
              ) : (
                explorerDocs.map((d) => {
                  const selected = activeExplorerDoc?.id === d.id;
                  const preview =
                    String(
                      d.data.email ||
                        d.data.subject ||
                        d.data.title ||
                        d.data.code ||
                        d.data.action ||
                        d.data.sessionId ||
                        d.data.plan ||
                        '',
                    ) || `${Object.keys(d.data).length} fields`;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDocId(d.id)}
                      style={{
                        textAlign: 'left',
                        padding: '10px 12px',
                        borderRadius: 10,
                        border: `1px solid ${selected ? 'var(--accent)' : 'var(--hairline)'}`,
                        backgroundColor: selected ? 'var(--accent-tonal)' : 'var(--s-low)',
                        color: 'var(--ink)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2,
                      }}
                    >
                      <span className="tabular" style={{ fontSize: 12, fontWeight: 600 }}>
                        {d.id}
                      </span>
                      <span
                        style={{
                          fontSize: 11.5,
                          color: 'var(--ink-2)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {preview}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div
              className="col-span-7"
              style={{
                borderRadius: 14,
                backgroundColor: 'var(--s-low)',
                border: '1px solid var(--hairline)',
                padding: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span className="tabular" style={{ fontSize: 12.5, fontWeight: 600 }}>
                  /{explorerCollection}/{activeExplorerDoc?.id ?? '—'}
                </span>
                {activeExplorerDoc && (
                  <button
                    type="button"
                    className="parry-btn"
                    style={{ height: 30, padding: '0 10px', fontSize: 12 }}
                    onClick={() => void handleCopyJson()}
                  >
                    {copiedJson ? 'Copied' : 'Copy JSON'}
                  </button>
                )}
              </div>

              <pre
                className="tabular"
                style={{
                  margin: 0,
                  padding: 14,
                  borderRadius: 10,
                  backgroundColor: 'var(--canvas)',
                  border: '1px solid var(--hairline)',
                  fontSize: 12,
                  lineHeight: 1.55,
                  color: 'var(--ink)',
                  overflow: 'auto',
                  maxHeight: 400,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                }}
              >
                {activeExplorerDoc
                  ? JSON.stringify(
                      { id: activeExplorerDoc.id, ...activeExplorerDoc.data },
                      null,
                      2,
                    )
                  : '// Select a document to inspect its JSON payload'}
              </pre>
            </div>
          </div>
        </section>
      )}

      {/* 7. Audit Logs Tab */}
      {tab === 'audit' && (
        <section
          className="parry-surface"
          style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          {logs.length === 0 ? (
            <div style={{ color: 'var(--ink-2)', fontSize: 13 }}>No audit log entries yet.</div>
          ) : (
            logs.map((l) => (
              <div
                key={l.id}
                className="tabular"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: 10,
                  borderRadius: 10,
                  backgroundColor: 'var(--s-low)',
                  border: '1px solid var(--hairline)',
                  fontSize: 12.5,
                }}
              >
                <span>
                  {l.action} -&gt; {l.target} ({l.detail})
                </span>
                <span style={{ color: 'var(--ink-2)' }}>{l.timestamp.slice(0, 19)}</span>
              </div>
            ))
          )}
        </section>
      )}
    </div>
  );
}
