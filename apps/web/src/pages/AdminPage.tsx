import React, { useEffect, useMemo, useState } from 'react';
import {
  IconActivity,
  IconAlert,
  IconLock,
  IconPlus,
  IconRefresh,
  addDoc,
  collection,
  doc,
  getDocs,
  getFirebaseDb,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  type AuditLogEntry,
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

type AdminTab = 'behavior' | 'users' | 'vip' | 'feedback' | 'audit';

interface UserRow {
  uid: string;
  email: string;
  plan: PlanTier;
  updatedAt: string;
}

export function AdminPage({ user, isFounder, t }: AdminPageProps) {
  const [tab, setTab] = useState<AdminTab>('behavior');
  const [loading, setLoading] = useState(false);

  const [users, setUsers] = useState<UserRow[]>([]);
  const [vipLinks, setVipLinks] = useState<VipLink[]>([]);
  const [tickets, setTickets] = useState<FeedbackTicket[]>([]);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [batches, setBatches] = useState<TelemetryBatch[]>([]);
  const [selectedRoute, setSelectedRoute] = useState<string>('all');

  const [newVipCode, setNewVipCode] = useState('');
  const [newVipNote, setNewVipNote] = useState('');

  const loadAll = async () => {
    if (!isFounder || !user) return;
    setLoading(true);
    const db = getFirebaseDb();
    try {
      const [uSnap, vSnap, fSnap, aSnap, tSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(50))),
        getDocs(query(collection(db, 'vip_links'), limit(50))),
        getDocs(query(collection(db, 'feedback'), orderBy('createdAt', 'desc'), limit(50))),
        getDocs(query(collection(db, 'admin_audit_logs'), orderBy('timestamp', 'desc'), limit(50))),
        getDocs(query(collection(db, 'telemetry_batches'), orderBy('createdAt', 'desc'), limit(120))),
      ]);

      setUsers(
        uSnap.docs.map((d) => ({
          uid: d.id,
          email: String(d.data().email || '—'),
          plan: (d.data().plan as PlanTier) || 'free',
          updatedAt: String(d.data().updatedAt || ''),
        })),
      );
      setVipLinks(vSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VipLink, 'id'>) })));
      setTickets(fSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackTicket, 'id'>) })));
      setLogs(aSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogEntry, 'id'>) })));
      setBatches(tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TelemetryBatch, 'id'>) })));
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
      b.events.map((ev) => ({ ...ev, batchSessionId: b.sessionId })),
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
    const db = getFirebaseDb();
    await addDoc(collection(db, 'admin_audit_logs'), {
      actorUid: user.uid,
      action,
      target,
      detail,
      timestamp: new Date().toISOString(),
    });
  };

  const handleCreateVip = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = (newVipCode.trim() || `VIP-${Math.random().toString(36).slice(2, 8)}`).toUpperCase();
    const db = getFirebaseDb();
    await setDoc(doc(db, 'vip_links', code), {
      code,
      tier: 'lifetime_vip',
      maxUses: 1,
      uses: 0,
      revoked: false,
      note: newVipNote.trim() || 'Founder grant',
      createdAt: new Date().toISOString(),
      createdBy: user.uid,
    });
    await logAction('create_vip', code, newVipNote.trim() || 'Lifetime VIP link');
    setNewVipCode('');
    setNewVipNote('');
    void loadAll();
  };

  const handleSetUserPlan = async (uid: string, plan: PlanTier) => {
    const db = getFirebaseDb();
    await setDoc(doc(db, 'user_entitlement_overrides', uid), { plan, updatedAt: new Date().toISOString() }, { merge: true });
    await setDoc(doc(db, 'users', uid), { plan, updatedAt: new Date().toISOString() }, { merge: true });
    await logAction('override_plan', uid, `Set plan to ${plan}`);
    void loadAll();
  };

  const handleTicketStatus = async (id: string, status: FeedbackTicket['status']) => {
    const db = getFirebaseDb();
    await updateDoc(doc(db, 'feedback', id), { status });
    await logAction('update_ticket', id, `Marked ${status}`);
    void loadAll();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="parry-enter">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <h1 className="display-tight" style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>
          {t('adminTitle')}
        </h1>
        <button type="button" className="parry-btn" disabled={loading} onClick={() => void loadAll()}>
          <IconRefresh size={14} />
          Refresh
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {(
          [
            ['behavior', t('adminTabBehavior')],
            ['users', t('adminTabUsers')],
            ['vip', t('adminTabVip')],
            ['feedback', t('adminTabFeedback')],
            ['audit', t('adminTabAudit')],
          ] as Array<[AdminTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`parry-btn ${tab === id ? 'parry-btn-primary' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Behavior & Heatmaps Tab */}
      {tab === 'behavior' && (
        <div className="parry-grid-12">
          {/* Interactive Click & Attention Heatmap */}
          <section className="parry-surface col-span-7" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                <IconActivity size={16} />
                <span>Click & Attention Heatmap</span>
              </div>
              <select
                className="parry-select"
                style={{ width: 180, minHeight: 34 }}
                value={selectedRoute}
                onChange={(e) => setSelectedRoute(e.target.value)}
              >
                <option value="all">All routes</option>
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

            {/* Conversion & Onboarding Funnel */}
            <div style={{ paddingTop: 12, borderTop: '1px solid var(--hairline)', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontWeight: 600, fontSize: 13.5 }}>Conversion & Onboarding Funnel</div>
              {analytics.funnel.map((row) => (
                <div key={row.step} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12.5 }}>
                  <span style={{ width: 132, color: 'var(--ink-2)' }}>{row.step}</span>
                  <div style={{ flex: 1, height: 10, borderRadius: 9999, backgroundColor: 'var(--s-low)', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${Math.round((row.count / analytics.maxFunnel) * 100)}%`,
                        backgroundColor: 'var(--accent)',
                      }}
                    />
                  </div>
                  <span className="tabular" style={{ width: 36, textAlign: 'right' }}>
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Right 5 cols: Active Sessions, OS/Region/Accent & Rage-Click/Error Hotspots */}
          <aside className="parry-surface-low col-span-5" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600 }}>Active Telemetry Sessions</span>
              <span className="parry-badge parry-badge-accent tabular">{analytics.uniqueSessions}</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>OS</div>
                {analytics.byOs.slice(0, 4).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span>{k}</span>
                    <span className="tabular">{v}</span>
                  </div>
                ))}
              </div>
              <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
                <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>Accent</div>
                {analytics.byAccent.slice(0, 4).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                    <span>{k}</span>
                    <span className="tabular">{v}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="parry-surface" style={{ padding: 12, borderRadius: 12 }}>
              <div style={{ fontSize: 11.5, color: 'var(--ink-2)', marginBottom: 6 }}>Top Regions</div>
              {analytics.byRegion.slice(0, 4).map(([k, v]) => (
                <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span>{k}</span>
                  <span className="tabular">{v}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13 }}>
                <IconAlert size={14} />
                <span>Rage-Click & Error Hotspots</span>
              </div>
              {analytics.hotspots.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>No rage-clicks or runtime errors recorded.</div>
              ) : (
                analytics.hotspots.slice(0, 6).map((h, i) => (
                  <div key={i} className="parry-surface" style={{ padding: 10, borderRadius: 10, fontSize: 12 }}>
                    <span className={`parry-badge ${h.type === 'error' ? 'parry-badge-danger' : 'parry-badge-warn'}`}>
                      {h.type}
                    </span>{' '}
                    <span className="tabular">{h.route}</span> · {h.label || h.trackId || `${h.x}%, ${h.y}%`}
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Users Inspector */}
      {tab === 'users' && (
        <section className="parry-surface" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {users.length === 0 ? (
            <div style={{ color: 'var(--ink-2)' }}>No user profiles found.</div>
          ) : (
            users.map((u) => (
              <div key={u.uid} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: 12, borderRadius: 12, backgroundColor: 'var(--s-low)' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{u.email}</div>
                  <div className="tabular" style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>{u.uid}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="parry-badge parry-badge-accent">{u.plan}</span>
                  <button type="button" className="parry-btn" style={{ height: 32 }} onClick={() => void handleSetUserPlan(u.uid, 'lifetime_vip')}>
                    Grant VIP
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* VIP Grants */}
      {tab === 'vip' && (
        <section className="parry-surface" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <form onSubmit={handleCreateVip} style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <input type="text" className="parry-input" style={{ maxWidth: 200 }} placeholder="Code (optional)" value={newVipCode} onChange={(e) => setNewVipCode(e.target.value)} />
            <input type="text" className="parry-input" style={{ flex: 1, minWidth: 200 }} placeholder="Note" value={newVipNote} onChange={(e) => setNewVipNote(e.target.value)} />
            <button type="submit" className="parry-btn parry-btn-primary">
              <IconPlus size={14} />
              Create VIP link
            </button>
          </form>

          {vipLinks.map((v) => (
            <div key={v.id} style={{ display: 'flex', justifyContent: 'space-between', padding: 12, borderRadius: 12, backgroundColor: 'var(--s-low)' }}>
              <div>
                <span className="tabular" style={{ fontWeight: 600 }}>{v.code}</span> · <span style={{ color: 'var(--ink-2)' }}>{v.note}</span>
              </div>
              <span className="parry-badge tabular">{v.uses}/{v.maxUses}</span>
            </div>
          ))}
        </section>
      )}

      {/* Feedback Triage */}
      {tab === 'feedback' && (
        <section className="parry-surface" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {tickets.map((tk) => (
            <div key={tk.id} style={{ padding: 14, borderRadius: 12, backgroundColor: 'var(--s-low)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{tk.subject}</strong>
                <span className="parry-badge">{tk.status}</span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{tk.message}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                <span style={{ color: 'var(--ink-2)' }}>{tk.email}</span>
                {tk.id && tk.status !== 'resolved' && (
                  <button type="button" className="parry-btn parry-btn-tonal" style={{ height: 30 }} onClick={() => void handleTicketStatus(tk.id!, 'resolved')}>
                    Mark resolved
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <section className="parry-surface" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {logs.map((l) => (
            <div key={l.id} className="tabular" style={{ display: 'flex', justifyContent: 'space-between', padding: 10, borderRadius: 10, backgroundColor: 'var(--s-low)', fontSize: 12.5 }}>
              <span>{l.action} → {l.target} ({l.detail})</span>
              <span style={{ color: 'var(--ink-2)' }}>{l.timestamp.slice(0, 19)}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
