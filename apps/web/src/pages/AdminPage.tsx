import React, { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_RUNTIME_CONFIG,
  IconActivity,
  IconAlert,
  IconCheck,
  IconCpu,
  IconDownload,
  IconLock,
  IconPlus,
  IconRefresh,
  IconSettings,
  IconShield,
  IconSliders,
  IconTelemetry,
  IconTrash,
  IconUser,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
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
  type OtaManifest,
  type PlanTier,
  type SystemRuntimeConfig,
  type TelemetryBatch,
  type TranslationKey,
  type User,
  type VipLink,
} from '@parry/shared';
import { CommandPalette, type StudioSection } from '../admin/CommandPalette';
import { DatabaseManager, type DbCollectionName, type RawDocRecord } from '../admin/DatabaseManager';
import { MemberDrawer } from '../admin/MemberDrawer';
import { screenMember, type MemberRecord, type TrustStatus } from '../admin/screening';

interface AdminPageProps {
  user: User | null;
  isFounder: boolean;
  t: (key: TranslationKey) => string;
}

function Sparkline({ points, color }: { points: number[]; color: string }) {
  const max = Math.max(1, ...points);
  const poly = points
    .map((v, i) => {
      const x = (i / Math.max(1, points.length - 1)) * 68;
      const y = 20 - (v / max) * 16;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width="72" height="24" viewBox="0 0 72 24" aria-hidden="true">
      <polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={poly} />
    </svg>
  );
}

export function AdminPage({ user, isFounder, t }: AdminPageProps) {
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

  // People & Screening filters + bulk selection
  const [memberSearch, setMemberSearch] = useState('');
  const [planFilter, setPlanFilter] = useState<'all' | PlanTier>('all');
  const [trustFilter, setTrustFilter] = useState<'all' | TrustStatus>('all');
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [bulkPlan, setBulkPlan] = useState<PlanTier>('pro_yearly');
  const [inspectedUid, setInspectedUid] = useState<string | null>(null);

  // Behavior filter
  const [selectedRoute, setSelectedRoute] = useState<string>('all');

  // Releases & VIP drafts
  const [newVipCode, setNewVipCode] = useState('');
  const [newVipNote, setNewVipNote] = useState('');
  const [clVersion, setClVersion] = useState('0.1.1');
  const [clTitle, setClTitle] = useState('');
  const [clDate, setClDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [clChannel, setClChannel] = useState<'stable' | 'beta'>('stable');
  const [clPlatforms, setClPlatforms] = useState('Windows 11, Web Portal');
  const [clSummary, setClSummary] = useState('');
  const [clHighlights, setClHighlights] = useState('');

  // Support Inbox filters & reply drafts
  const [ticketPlatform, setTicketPlatform] = useState<'all' | FeedbackPlatform>('all');
  const [ticketStatus, setTicketStatus] = useState<'all' | FeedbackTicket['status']>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Global Ctrl+K shortcut inside Founder Studio
  useEffect(() => {
    if (!isFounder || !user) return;
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFounder, user]);

  const loadOtaStatus = async () => {
    try {
      const res = await fetch('/downloads/latest.json', { cache: 'no-store' });
      if (res.ok) {
        setOtaManifest((await res.json()) as OtaManifest);
        setOtaSource('parry-focus.web.app/downloads/latest.json');
        return;
      }
    } catch {
      // fallback
    }
    try {
      const ghRes = await fetch('https://api.github.com/repos/achala500/parry-launch/releases/latest');
      if (ghRes.ok) {
        const rel = (await ghRes.json()) as { tag_name?: string; body?: string; published_at?: string };
        setOtaManifest({
          version: (rel.tag_name || '0.1.0').replace(/^v/, ''),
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
    if (!isFounder || !user) return;
    setLoading(true);
    const db = getFirebaseDb();
    try {
      const [uSnap, vSnap, fSnap, aSnap, tSnap, cSnap, oSnap, sysSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(120))),
        getDocs(query(collection(db, 'vip_links'), limit(60))),
        getDocs(query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(80))),
        getDocs(query(collection(db, 'admin_audit_logs'), orderBy('timestamp', 'desc'), limit(80))),
        getDocs(query(collection(db, 'telemetry_batches'), orderBy('createdAt', 'desc'), limit(160))),
        getDocs(query(collection(db, 'changelogs'), orderBy('date', 'desc'), limit(40))).catch(() => null),
        getDocs(query(collection(db, 'user_entitlement_overrides'), limit(80))).catch(() => null),
        getDoc(doc(db, 'system_config', 'runtime')).catch(() => null),
      ]);

      const rows: MemberRecord[] = uSnap.docs.map((d) => {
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
      });
      setMembers(rows);
      setVipLinks(vSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VipLink, 'id'>) })));
      setTickets(fSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackTicket, 'id'>) })));
      setLogs(aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) })));
      setBatches(tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TelemetryBatch, 'id'>) })));
      setChangelogs(cSnap ? cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ChangelogEntry, 'id'>) })) : []);

      const mergedCfg: SystemRuntimeConfig = sysSnap?.exists()
        ? { ...DEFAULT_RUNTIME_CONFIG, ...(sysSnap.data() as Partial<SystemRuntimeConfig>) }
        : DEFAULT_RUNTIME_CONFIG;
      setRuntimeCfg(mergedCfg);

      setDbDocs({
        users: uSnap.docs.map((d) => ({ id: d.id, data: d.data() })),
        feedback: fSnap.docs.map((d) => ({ id: d.id, data: d.data() })),
        changelogs: cSnap ? cSnap.docs.map((d) => ({ id: d.id, data: d.data() })) : [],
        vip_links: vSnap.docs.map((d) => ({ id: d.id, data: d.data() })),
        telemetry_batches: tSnap.docs.map((d) => ({ id: d.id, data: d.data() })),
        user_entitlement_overrides: oSnap ? oSnap.docs.map((d) => ({ id: d.id, data: d.data() })) : [],
        admin_audit_logs: aSnap.docs.map((d) => ({ id: d.id, data: d.data() })),
        system_config: sysSnap?.exists() ? [{ id: 'runtime', data: sysSnap.data() }] : [],
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isFounder && user) {
      void loadAll();
      void loadOtaStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFounder, user]);

  // Run automated screening across all members
  const screenedMembers = useMemo(
    () => members.map((m) => ({ member: m, screening: screenMember(m, batches) })),
    [members, batches],
  );

  // Aggregate behavior analytics
  const analytics = useMemo(() => {
    const allEvents = batches.flatMap((b) =>
      b.events.map((ev) => ({ ...ev, batchSessionId: b.sessionId })),
    );
    const routes = Array.from(new Set(allEvents.map((e) => e.route))).sort();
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
      return { step, count: uniqueSessions.size };
    });
    const maxFunnel = Math.max(1, ...funnel.map((f) => f.count));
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
      maxFunnel,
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
        <div style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: 'var(--s-high)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--ink-2)' }}>
          <IconLock size={20} />
        </div>
        <h1 className="display-tight" style={{ margin: 0, fontSize: 22 }}>{t('adminLockedTitle')}</h1>
        <p style={{ margin: 0, color: 'var(--ink-2)', fontSize: 14 }}>{t('adminLockedDesc')}</p>
      </div>
    );
  }

  const logAction = async (action: string, target: string, detail: string) => {
    await addDoc(collection(getFirebaseDb(), 'admin_audit_logs'), {
      actorUid: user.uid,
      action,
      target,
      detail,
      timestamp: new Date().toISOString(),
    });
  };

  const handleChangePlan = async (uid: string, plan: PlanTier) => {
    const db = getFirebaseDb();
    const now = new Date().toISOString();
    await setDoc(doc(db, 'user_entitlement_overrides', uid), { plan, updatedAt: now }, { merge: true });
    await setDoc(doc(db, 'users', uid), { plan, updatedAt: now }, { merge: true });
    await logAction('set_plan', uid, `Updated plan to ${plan}`);
    await loadAll();
  };

  const handleBulkAssignPlan = async () => {
    if (selectedUids.length === 0) return;
    const db = getFirebaseDb();
    const now = new Date().toISOString();
    for (const uid of selectedUids) {
      await setDoc(doc(db, 'user_entitlement_overrides', uid), { plan: bulkPlan, updatedAt: now }, { merge: true });
      await setDoc(doc(db, 'users', uid), { plan: bulkPlan, updatedAt: now }, { merge: true });
    }
    await logAction('bulk_set_plan', `${selectedUids.length} members`, `Assigned ${bulkPlan}`);
    setSelectedUids([]);
    await loadAll();
  };

  const handleTogglePause = async (uid: string, paused: boolean) => {
    await setDoc(
      doc(getFirebaseDb(), 'users', uid),
      { paused, updatedAt: new Date().toISOString() },
      { merge: true },
    );
    await logAction(paused ? 'pause_account' : 'restore_account', uid, paused ? 'Account paused' : 'Account restored');
    await loadAll();
  };

  const handleSaveNote = async (uid: string, founderNote: string) => {
    await setDoc(
      doc(getFirebaseDb(), 'users', uid),
      { founderNote, updatedAt: new Date().toISOString() },
      { merge: true },
    );
    await logAction('update_founder_note', uid, founderNote.slice(0, 60) || 'Cleared note');
    await loadAll();
  };

  const handleSaveRuntimeConfig = async (next: SystemRuntimeConfig) => {
    const payload: SystemRuntimeConfig = {
      ...next,
      updatedAt: new Date().toISOString(),
      updatedBy: user.uid,
    };
    setRuntimeCfg(payload);
    await setDoc(doc(getFirebaseDb(), 'system_config', 'runtime'), payload, { merge: true });
    await logAction('update_runtime_config', 'system_config/runtime', `maintenance=${payload.maintenanceMode}, signups=${payload.allowSignups}, regional=${payload.regionalPricingEnabled}`);
    setCfgSavedMsg('Live platform settings saved.');
    window.setTimeout(() => setCfgSavedMsg(null), 2600);
    void loadAll();
  };

  const handleCreateVip = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = (newVipCode.trim() || `VIP-${Math.random().toString(36).slice(2, 8)}`).toUpperCase();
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
    void loadAll();
  };

  const handleCreateChangelog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clVersion.trim() || !clTitle.trim()) return;
    const entry: Omit<ChangelogEntry, 'id'> = {
      version: clVersion.trim(),
      title: clTitle.trim(),
      date: clDate,
      channel: clChannel,
      platforms: clPlatforms.split(',').map((s) => s.trim()).filter(Boolean),
      summary: clSummary.trim(),
      highlights: clHighlights.split('\n').map((s) => s.trim()).filter(Boolean),
      published: true,
    };
    await addDoc(collection(getFirebaseDb(), 'changelogs'), entry);
    await logAction('publish_release', `v${entry.version}`, entry.title);
    setClTitle('');
    setClSummary('');
    setClHighlights('');
    void loadAll();
  };

  const handleSaveTicket = async (tk: FeedbackTicket, status: FeedbackTicket['status']) => {
    if (!tk.id) return;
    const adminNote = (replyDrafts[tk.id] ?? tk.adminNote ?? '').trim();
    await updateDoc(doc(getFirebaseDb(), 'feedback', tk.id), { status, adminNote });
    await logAction('update_support_ticket', tk.id, `${status}${adminNote ? ' · reply sent' : ''}`);
    void loadAll();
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
  const flaggedMembersCount = screenedMembers.filter((s) => s.screening.trustStatus !== 'Clear').length;

  const railItems: Array<{ id: StudioSection; label: string; badge?: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <IconTelemetry size={15} /> },
    { id: 'people', label: 'People & Screening', badge: flaggedMembersCount > 0 ? String(flaggedMembersCount) : undefined, icon: <IconUser size={15} /> },
    { id: 'behavior', label: 'Behavior & Maps', icon: <IconActivity size={15} /> },
    { id: 'releases', label: 'Releases & VIP', icon: <IconDownload size={15} /> },
    { id: 'inbox', label: 'Support Inbox', badge: openTicketsCount > 0 ? String(openTicketsCount) : undefined, icon: <IconShield size={15} /> },
    { id: 'controls', label: 'Platform Controls', icon: <IconSliders size={15} /> },
    { id: 'data', label: 'Data & Audit', icon: <IconCpu size={15} /> },
  ];

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '228px minmax(0, 1fr)', gap: 24, alignItems: 'start' }} className="parry-enter">
      {/* Slim 228px Left Command Rail */}
      <aside
        className="parry-surface-low"
        style={{
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          position: 'sticky',
          top: 84,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px' }}>
          <span style={{ fontWeight: 700, fontSize: 13.5, letterSpacing: '0.02em' }}>Founder Studio</span>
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
          <span className="tabular" style={{ fontSize: 10.5, padding: '1px 5px', borderRadius: 5, backgroundColor: 'var(--s-low)', border: '1px solid var(--hairline)' }}>
            Ctrl K
          </span>
        </button>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {railItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`parry-btn ${active ? 'parry-btn-tonal' : 'parry-btn-ghost'}`}
                style={{ justifyContent: 'space-between', height: 38, padding: '0 12px', fontSize: 13 }}
                onClick={() => setSection(item.id)}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="parry-badge parry-badge-warn tabular" style={{ height: 19, padding: '0 7px', fontSize: 10.5 }}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div style={{ borderTop: '1px solid var(--hairline)', paddingTop: 10 }}>
          <button
            type="button"
            className="parry-btn"
            style={{ width: '100%', height: 34, fontSize: 12 }}
            disabled={loading}
            onClick={() => { void loadAll(); void loadOtaStatus(); }}
          >
            <IconRefresh size={13} />
            {loading ? 'Refreshing...' : 'Refresh data'}
          </button>
        </div>
      </aside>

      {/* Single-Focus Workspace Canvas */}
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* 1. OVERVIEW */}
        {section === 'overview' && (
          <>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <h1 className="display-tight" style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>Overview</h1>
                <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-2)' }}>
                  Live product health, member screening summary, and Windows release status.
                </p>
              </div>
              {otaManifest && (
                <span className="parry-badge parry-badge-active tabular">
                  <IconDownload size={12} />
                  OTA v{otaManifest.version} · {otaSource}
                </span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
              {[
                { label: 'Members', value: String(members.length), color: 'var(--accent)', pts: [1, 2, 2, 3, Math.max(1, members.length)] },
                { label: 'Active Sessions', value: String(analytics.uniqueSessions), color: 'var(--status-active)', pts: analytics.trend },
                { label: 'Download Rate', value: `${analytics.downloadRate}%`, color: 'var(--accent)', pts: analytics.funnel.map((f) => f.count) },
                { label: 'Friction Rate', value: `${analytics.frictionRate}%`, color: analytics.frictionRate > 5 ? 'var(--status-danger)' : 'var(--status-warn)', pts: [0, 1, 0, analytics.hotspots.length] },
              ].map((kpi) => (
                <div key={kpi.label} className="parry-surface" style={{ padding: 20, borderRadius: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{kpi.label}</div>
                    <div className="tabular display-tight" style={{ fontSize: 28, fontWeight: 700, marginTop: 4 }}>{kpi.value}</div>
                  </div>
                  <Sparkline points={kpi.pts} color={kpi.color} />
                </div>
              ))}
            </div>

            <div className="parry-grid-12">
              <section className="parry-surface col-span-7" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>Quick Actions</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                  <button type="button" className="parry-btn parry-btn-primary" onClick={() => setSection('people')}>
                    Review members ({flaggedMembersCount} flagged)
                  </button>
                  <button type="button" className="parry-btn" onClick={() => setSection('releases')}>
                    Publish release note
                  </button>
                  <button type="button" className="parry-btn" onClick={() => setSection('inbox')}>
                    Open support inbox ({openTicketsCount})
                  </button>
                  <button type="button" className="parry-btn" onClick={() => setSection('controls')}>
                    <IconSettings size={14} />
                    Live site controls
                  </button>
                </div>
              </section>

              <aside className="parry-surface-low col-span-5" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontWeight: 600, fontSize: 15 }}>Live Site Status</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: 'var(--ink-2)' }}>New sign-ups</span>
                  <span className={`parry-badge ${runtimeCfg.allowSignups ? 'parry-badge-active' : 'parry-badge-warn'}`}>
                    {runtimeCfg.allowSignups ? 'Open' : 'Paused'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: 'var(--ink-2)' }}>Fair regional pricing</span>
                  <span className={`parry-badge ${runtimeCfg.regionalPricingEnabled ? 'parry-badge-active' : ''}`}>
                    {runtimeCfg.regionalPricingEnabled ? 'Enabled' : 'Global USD'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span style={{ color: 'var(--ink-2)' }}>Maintenance notice</span>
                  <span className={`parry-badge ${runtimeCfg.maintenanceMode ? 'parry-badge-danger' : 'parry-badge-active'}`}>
                    {runtimeCfg.maintenanceMode ? 'Active' : 'Normal'}
                  </span>
                </div>
              </aside>
            </div>
          </>
        )}

        {/* 2. PEOPLE & SCREENING */}
        {section === 'people' && (
          <section className="parry-surface" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>People & Automated Screening</h2>
                <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-2)' }}>
                  Health score, engagement tier, and trust status computed from live profiles and consented activity.
                </p>
              </div>
              {selectedUids.length > 0 && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <select className="parry-select" style={{ width: 150, minHeight: 34 }} value={bulkPlan} onChange={(e) => setBulkPlan(e.target.value as PlanTier)}>
                    <option value="free">Free</option>
                    <option value="pro_monthly">Pro Monthly</option>
                    <option value="pro_yearly">Pro Yearly</option>
                    <option value="lifetime_vip">Lifetime VIP</option>
                  </select>
                  <button type="button" className="parry-btn parry-btn-primary" style={{ height: 34 }} onClick={() => void handleBulkAssignPlan()}>
                    Apply to {selectedUids.length}
                  </button>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <input
                type="text"
                className="parry-input"
                style={{ flex: 1, minWidth: 220 }}
                placeholder="Search by name, @handle, email, or UID..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
              />
              <select className="parry-select" style={{ width: 150 }} value={planFilter} onChange={(e) => setPlanFilter(e.target.value as 'all' | PlanTier)}>
                <option value="all">All plans</option>
                <option value="free">Free</option>
                <option value="pro_monthly">Pro Monthly</option>
                <option value="pro_yearly">Pro Yearly</option>
                <option value="lifetime_vip">Lifetime VIP</option>
              </select>
              <select className="parry-select" style={{ width: 160 }} value={trustFilter} onChange={(e) => setTrustFilter(e.target.value as 'all' | TrustStatus)}>
                <option value="all">All trust states</option>
                <option value="Clear">Clear</option>
                <option value="Watch">Watch</option>
                <option value="Needs Review">Needs Review</option>
              </select>
            </div>

            {filteredPeople.length === 0 ? (
              <div style={{ color: 'var(--ink-2)', fontSize: 13.5, padding: 12 }}>No members match these filters.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {filteredPeople.map(({ member, screening }) => {
                  const checked = selectedUids.includes(member.uid);
                  const trustClass =
                    screening.trustStatus === 'Clear'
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
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedUids((prev) =>
                              checked ? prev.filter((id) => id !== member.uid) : [...prev, member.uid],
                            )
                          }
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>
                            {member.displayName || member.email}
                            {member.paused && <span className="parry-badge parry-badge-danger" style={{ marginLeft: 8 }}>Paused</span>}
                          </div>
                          <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                            {member.handle ? `@${member.handle} · ` : ''}{member.email}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <div style={{ width: 92 }}>
                          <div className="tabular" style={{ fontSize: 11, color: 'var(--ink-2)', marginBottom: 3 }}>
                            Health {screening.healthScore}
                          </div>
                          <div style={{ height: 5, borderRadius: 9999, backgroundColor: 'var(--s-high)', overflow: 'hidden' }}>
                            <div
                              style={{
                                height: '100%',
                                width: `${screening.healthScore}%`,
                                backgroundColor: screening.healthScore >= 75 ? 'var(--status-active)' : screening.healthScore >= 45 ? 'var(--status-warn)' : 'var(--status-danger)',
                              }}
                            />
                          </div>
                        </div>
                        <span className={`parry-badge ${trustClass}`}>{screening.trustStatus}</span>
                        <span className="parry-badge parry-badge-accent">{member.plan}</span>
                        <button type="button" className="parry-btn parry-btn-tonal" style={{ height: 34 }} onClick={() => setInspectedUid(member.uid)}>
                          Inspect
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 3. BEHAVIOR & MAPS */}
        {section === 'behavior' && (
          <div className="parry-grid-12">
            <section className="parry-surface col-span-7" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontWeight: 600, fontSize: 16 }}>Click & Attention Heatmap</span>
                <select className="parry-select" style={{ width: 190, minHeight: 34 }} value={selectedRoute} onChange={(e) => setSelectedRoute(e.target.value)}>
                  <option value="all">All routes</option>
                  {analytics.routes.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, minmax(0, 1fr))', gap: 4 }}>
                {analytics.grid.map((val, idx) => {
                  const ratio = val / analytics.maxHeat;
                  const bg = val === 0 ? 'var(--s-low)' : ratio < 0.35 ? 'var(--accent-tonal)' : ratio < 0.7 ? 'var(--accent)' : 'var(--status-danger)';
                  return (
                    <div
                      key={idx}
                      title={`Zone (${(idx % 10) * 10}%, ${Math.floor(idx / 10) * 10}%): ${val}`}
                      style={{ aspectRatio: '16 / 10', borderRadius: 6, backgroundColor: bg, border: '1px solid var(--hairline)' }}
                    />
                  );
                })}
              </div>

              <div style={{ paddingTop: 12, borderTop: '1px solid var(--hairline)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>Onboarding & Download Funnel</div>
                {analytics.funnel.map((row) => (
                  <div key={row.step} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12.5 }}>
                    <span style={{ width: 132, color: 'var(--ink-2)' }}>{row.step}</span>
                    <div style={{ flex: 1, height: 10, borderRadius: 9999, backgroundColor: 'var(--s-low)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${Math.round((row.count / analytics.maxFunnel) * 100)}%`, backgroundColor: 'var(--accent)' }} />
                    </div>
                    <span className="tabular" style={{ width: 38, textAlign: 'right' }}>{row.count}</span>
                  </div>
                ))}
              </div>
            </section>

            <aside className="parry-surface-low col-span-5" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>Operating System</div>
                  {analytics.byOs.slice(0, 4).map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                      <span>{k}</span>
                      <span className="tabular">{v}</span>
                    </div>
                  ))}
                </div>
                <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
                  <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>Language</div>
                  {analytics.byLocale.slice(0, 4).map(([k, v]) => (
                    <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                      <span className="tabular">{k.toUpperCase()}</span>
                      <span className="tabular">{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>Top Time Zones</div>
                {analytics.byRegion.slice(0, 4).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span>{k}</span>
                    <span className="tabular">{v}</span>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13.5 }}>
                  <IconAlert size={14} />
                  <span>Friction & Error Hotspots</span>
                </div>
                {analytics.hotspots.length === 0 ? (
                  <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>No rage-clicks or runtime errors recorded.</div>
                ) : (
                  analytics.hotspots.slice(0, 6).map((h, i) => (
                    <div key={i} className="parry-surface" style={{ padding: 10, borderRadius: 10, fontSize: 12 }}>
                      <span className={`parry-badge ${h.type === 'error' ? 'parry-badge-danger' : 'parry-badge-warn'}`}>{h.type}</span>{' '}
                      <span className="tabular">{h.route}</span> · {h.label || h.trackId || `${h.x}%, ${h.y}%`}
                    </div>
                  ))
                )}
              </div>
            </aside>
          </div>
        )}

        {/* 4. RELEASES & VIP */}
        {section === 'releases' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="parry-grid-12">
              <section className="parry-surface col-span-6" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ fontWeight: 600, fontSize: 16 }}>Publish Release Note</div>
                <form onSubmit={handleCreateChangelog} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                    <input type="text" required className="parry-input tabular" placeholder="0.1.1" value={clVersion} onChange={(e) => setClVersion(e.target.value)} />
                    <input type="date" required className="parry-input tabular" value={clDate} onChange={(e) => setClDate(e.target.value)} />
                    <select className="parry-select" value={clChannel} onChange={(e) => setClChannel(e.target.value as 'stable' | 'beta')}>
                      <option value="stable">Stable</option>
                      <option value="beta">Beta</option>
                    </select>
                  </div>
                  <input type="text" required className="parry-input" placeholder="Release title" value={clTitle} onChange={(e) => setClTitle(e.target.value)} />
                  <input type="text" className="parry-input" placeholder="Platforms (comma-separated)" value={clPlatforms} onChange={(e) => setClPlatforms(e.target.value)} />
                  <textarea className="parry-textarea" placeholder="Plain-English summary" value={clSummary} onChange={(e) => setClSummary(e.target.value)} style={{ minHeight: 68 }} />
                  <textarea className="parry-textarea" placeholder="Highlights (one per line)" value={clHighlights} onChange={(e) => setClHighlights(e.target.value)} style={{ minHeight: 80 }} />
                  <button type="submit" className="parry-btn parry-btn-primary">
                    <IconPlus size={14} />
                    Publish to /changelog
                  </button>
                </form>
              </section>

              <aside className="parry-surface-low col-span-6" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="parry-surface" style={{ padding: 16, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600 }}>Desktop Auto-Update Feed</span>
                    <span className="parry-badge parry-badge-active tabular">{otaManifest ? `v${otaManifest.version}` : 'Offline'}</span>
                  </div>
                  <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)' }}>{otaSource}</div>
                  {otaManifest && <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{otaManifest.notes}</div>}
                </div>

                {changelogs.map((c) => (
                  <div key={c.id} className="parry-surface" style={{ padding: 12, borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>v{c.version} · {c.title}</div>
                      <div className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>{c.date} · {c.published ? 'Published' : 'Draft'}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="parry-btn"
                        style={{ height: 30, fontSize: 12 }}
                        onClick={async () => {
                          if (!c.id) return;
                          await updateDoc(doc(getFirebaseDb(), 'changelogs', c.id), { published: !c.published });
                          await logAction('toggle_release', c.version, c.published ? 'Moved to draft' : 'Published');
                          void loadAll();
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
                          await deleteDoc(doc(getFirebaseDb(), 'changelogs', c.id));
                          await logAction('delete_release', c.version, c.title);
                          void loadAll();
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
            <section className="parry-surface" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontWeight: 600, fontSize: 16 }}>VIP Invite Codes</div>
              <form onSubmit={handleCreateVip} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <input type="text" className="parry-input" style={{ maxWidth: 200 }} placeholder="Code (optional)" value={newVipCode} onChange={(e) => setNewVipCode(e.target.value)} />
                <input type="text" className="parry-input" style={{ flex: 1, minWidth: 200 }} placeholder="Recipient note" value={newVipNote} onChange={(e) => setNewVipNote(e.target.value)} />
                <button type="submit" className="parry-btn parry-btn-primary">
                  <IconPlus size={14} />
                  Create invite
                </button>
              </form>
              {vipLinks.map((v) => (
                <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: 'var(--s-low)' }}>
                  <div>
                    <span className="tabular" style={{ fontWeight: 600 }}>{v.code}</span> · <span style={{ color: 'var(--ink-2)' }}>{v.note}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className={`parry-badge ${v.revoked ? 'parry-badge-danger' : 'parry-badge-active'}`}>{v.revoked ? 'Revoked' : `${v.uses}/${v.maxUses}`}</span>
                    <button
                      type="button"
                      className="parry-btn"
                      style={{ height: 30, fontSize: 12 }}
                      onClick={async () => {
                        await updateDoc(doc(getFirebaseDb(), 'vip_links', v.id), { revoked: !v.revoked });
                        await logAction(v.revoked ? 'restore_vip' : 'revoke_vip', v.code, v.note);
                        void loadAll();
                      }}
                    >
                      {v.revoked ? 'Restore' : 'Revoke'}
                    </button>
                  </div>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* 5. SUPPORT INBOX */}
        {section === 'inbox' && (
          <section className="parry-surface" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Support Inbox</h2>
              <div style={{ display: 'flex', gap: 8 }}>
                <select className="parry-select" style={{ width: 170, minHeight: 34 }} value={ticketPlatform} onChange={(e) => setTicketPlatform(e.target.value as 'all' | FeedbackPlatform)}>
                  <option value="all">All platforms</option>
                  <option value="windows_11">Windows 11</option>
                  <option value="windows_10">Windows 10</option>
                  <option value="browser_extension">Extension</option>
                  <option value="web_portal">Web Portal</option>
                </select>
                <select className="parry-select" style={{ width: 150, minHeight: 34 }} value={ticketStatus} onChange={(e) => setTicketStatus(e.target.value as 'all' | FeedbackTicket['status'])}>
                  <option value="all">All statuses</option>
                  <option value="open">Open</option>
                  <option value="in_review">In review</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            {filteredTickets.length === 0 ? (
              <div style={{ fontSize: 13.5, color: 'var(--ink-2)', padding: 12 }}>No support messages match these filters.</div>
            ) : (
              filteredTickets.map((tk) => (
                <div key={tk.id} style={{ padding: 16, borderRadius: 14, backgroundColor: 'var(--s-low)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>{tk.subject}</strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <span className="parry-badge">{tk.platform}</span>
                      <span className={`parry-badge ${tk.status === 'resolved' ? 'parry-badge-active' : 'parry-badge-warn'}`}>{tk.status}</span>
                    </div>
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--ink-2)' }}>{tk.message}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{tk.email} · {tk.category} · v{tk.appVersion || '0.1.0'}</div>
                  {tk.id && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      <input
                        type="text"
                        className="parry-input"
                        style={{ flex: 1, minWidth: 220 }}
                        placeholder="Write a polite team reply..."
                        value={replyDrafts[tk.id] ?? tk.adminNote ?? ''}
                        onChange={(e) => setReplyDrafts({ ...replyDrafts, [tk.id!]: e.target.value })}
                      />
                      <button type="button" className="parry-btn" style={{ height: 38 }} onClick={() => void handleSaveTicket(tk, 'in_review')}>
                        In review
                      </button>
                      <button type="button" className="parry-btn parry-btn-primary" style={{ height: 38 }} onClick={() => void handleSaveTicket(tk, 'resolved')}>
                        <IconCheck size={14} />
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </section>
        )}

        {/* 6. LIVE PLATFORM CONTROLS */}
        {section === 'controls' && (
          <section className="parry-surface" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Live Platform Controls</h2>
                <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-2)' }}>
                  Changes apply immediately across parry-focus.web.app and are recorded in the activity log.
                </p>
              </div>
              {cfgSavedMsg && <span className="parry-badge parry-badge-active">{cfgSavedMsg}</span>}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {[
                { key: 'announcementEnabled' as const, title: 'Site Announcement Banner', desc: 'Show a calm top notice across all public pages.' },
                { key: 'allowSignups' as const, title: 'Allow New Sign-Ups', desc: 'Let new members register on the Account page.' },
                { key: 'regionalPricingEnabled' as const, title: 'Fair Regional Pricing', desc: 'Apply verified local currency adjustments on Pricing.' },
                { key: 'downloadsEnabled' as const, title: 'Public Installer Downloads', desc: 'Keep Windows installer downloads available on the homepage.' },
                { key: 'maintenanceMode' as const, title: 'Maintenance Notice Mode', desc: 'Display a polite maintenance notice on the website.' },
              ].map((item) => (
                <div key={item.key} className="parry-surface-low" style={{ padding: 16, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{item.title}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={runtimeCfg[item.key]}
                    data-checked={runtimeCfg[item.key]}
                    className="parry-switch"
                    onClick={() => void handleSaveRuntimeConfig({ ...runtimeCfg, [item.key]: !runtimeCfg[item.key] })}
                  >
                    <span className="parry-switch-thumb" />
                  </button>
                </div>
              ))}
            </div>

            <div className="parry-surface-low" style={{ padding: 18, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>Announcement Banner Text</label>
                <input
                  type="text"
                  className="parry-input"
                  placeholder="e.g. PARRY v0.1.0 for Windows 11 is now live."
                  value={runtimeCfg.announcementText}
                  onChange={(e) => setRuntimeCfg({ ...runtimeCfg, announcementText: e.target.value })}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>Maintenance Notice Message</label>
                <input
                  type="text"
                  className="parry-input"
                  value={runtimeCfg.maintenanceNote}
                  onChange={(e) => setRuntimeCfg({ ...runtimeCfg, maintenanceNote: e.target.value })}
                />
              </div>
              <button
                type="button"
                className="parry-btn parry-btn-primary"
                style={{ width: 'fit-content' }}
                onClick={() => void handleSaveRuntimeConfig(runtimeCfg)}
              >
                Save messages
              </button>
            </div>
          </section>
        )}

        {/* 7. DATA & AUDIT */}
        {section === 'data' && (
          <DatabaseManager
            dbDocs={dbDocs}
            logs={logs}
            onSaveDocument={async (col, docId, parsed) => {
              await setDoc(doc(getFirebaseDb(), col, docId), parsed);
              await logAction('edit_document', `${col}/${docId}`, 'Saved edited JSON');
              await loadAll();
            }}
            onDeleteDocument={async (col, docId) => {
              await deleteDoc(doc(getFirebaseDb(), col, docId));
              await logAction('delete_document', `${col}/${docId}`, 'Deleted record');
              await loadAll();
            }}
          />
        )}
      </div>

      {/* Slide-Over Member Profile Drawer */}
      <MemberDrawer
        member={inspectedEntry?.member ?? null}
        screening={inspectedEntry?.screening ?? null}
        onClose={() => setInspectedUid(null)}
        onChangePlan={handleChangePlan}
        onTogglePause={handleTogglePause}
        onSaveNote={handleSaveNote}
      />

      {/* Global Ctrl+K Command Palette */}
      <CommandPalette
        open={cmdOpen}
        members={members}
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
