import { useEffect, useMemo, useState } from 'react';
import {
  IconAlertCircle,
  IconCheck,
  IconCopy,
  IconTrash,
  createTranslator,
  detectBrowserLocale,
  mapFirebaseError,
  type AuditLogEntry,
  type TranslateFn,
} from '@parry/shared';

export type DbCollectionName =
  | 'users'
  | 'feedback'
  | 'changelogs'
  | 'vip_links'
  | 'telemetry_batches'
  | 'user_entitlement_overrides'
  | 'admin_audit_logs'
  | 'system_config';

export const DB_COLLECTIONS: DbCollectionName[] = [
  'users',
  'feedback',
  'changelogs',
  'vip_links',
  'telemetry_batches',
  'user_entitlement_overrides',
  'system_config',
  'admin_audit_logs',
];

const COLLECTION_META: Record<DbCollectionName, { label: string; desc: string }> = {
  users: { label: 'Accounts & Profiles', desc: 'Member profiles, preferences, and plan settings' },
  feedback: { label: 'Support Messages', desc: 'Desktop and web support tickets with attached stats' },
  changelogs: { label: 'Release Notes', desc: 'Published and draft version notes shown on /changelog' },
  vip_links: { label: 'VIP Invites', desc: 'Lifetime invite codes and usage counters' },
  telemetry_batches: { label: 'Usage Diagnostics', desc: 'Opt-in anonymous usage summaries' },
  user_entitlement_overrides: { label: 'Plan Overrides', desc: 'Founder plan grants synced with profiles' },
  system_config: { label: 'Site Controls', desc: 'Live banner, sign-ups, pricing, and maintenance state' },
  admin_audit_logs: { label: 'Activity Log', desc: 'Read-only record of Founder Studio changes' },
};

export interface RawDocRecord {
  id: string;
  data: Record<string, unknown>;
}

interface DatabaseManagerProps {
  dbDocs: Record<DbCollectionName, RawDocRecord[]>;
  logs: AuditLogEntry[];
  permissionDeniedCols?: DbCollectionName[];
  userUid?: string;
  t?: TranslateFn;
  onSaveDocument: (col: DbCollectionName, docId: string, parsed: Record<string, unknown>) => Promise<void>;
  onDeleteDocument: (col: DbCollectionName, docId: string) => Promise<void>;
}

export function DatabaseManager({
  dbDocs,
  logs,
  permissionDeniedCols = [],
  userUid,
  t,
  onSaveDocument,
  onDeleteDocument,
}: DatabaseManagerProps) {
  const tr = useMemo(() => t ?? createTranslator(detectBrowserLocale()), [t]);
  const [subTab, setSubTab] = useState<'collections' | 'audit'>('collections');
  const [activeCol, setActiveCol] = useState<DbCollectionName>('users');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftJson, setDraftJson] = useState('');
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedDoc, setCopiedDoc] = useState(false);
  const [busy, setBusy] = useState(false);

  const list = dbDocs[activeCol].filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return item.id.toLowerCase().includes(q) || JSON.stringify(item.data).toLowerCase().includes(q);
  });

  const selectedDoc = list.find((d) => d.id === selectedId) ?? list[0] ?? null;
  const activeColDenied = permissionDeniedCols.includes(activeCol);
  const auditColDenied = permissionDeniedCols.includes('admin_audit_logs');

  useEffect(() => {
    setDraftJson(selectedDoc ? JSON.stringify(selectedDoc.data, null, 2) : '');
    setEditing(false);
    setConfirmDelete(false);
    setStatusMsg(null);
    setErrorMsg(null);
    setCopiedDoc(false);
  }, [selectedDoc?.id, activeCol]);

  const handleSave = async () => {
    if (!selectedDoc) return;
    setErrorMsg(null);
    setStatusMsg(null);
    let parsed: Record<string, unknown>;
    try {
      const val = JSON.parse(draftJson);
      if (!val || typeof val !== 'object' || Array.isArray(val)) {
        throw new Error('Please enter a valid JSON object.');
      }
      parsed = val as Record<string, unknown>;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Please check your JSON formatting.');
      return;
    }

    setBusy(true);
    try {
      await onSaveDocument(activeCol, selectedDoc.id, parsed);
      setEditing(false);
      setStatusMsg('Record saved and added to Activity Log.');
    } catch (err) {
      setErrorMsg(mapFirebaseError(err, tr).message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedDoc) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      await onDeleteDocument(activeCol, selectedDoc.id);
      setConfirmDelete(false);
      setSelectedId(null);
      setStatusMsg('Record deleted and added to Activity Log.');
    } catch (err) {
      setErrorMsg(mapFirebaseError(err, tr).message);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyJson = async () => {
    if (!selectedDoc) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(selectedDoc.data, null, 2));
      setCopiedDoc(true);
      window.setTimeout(() => setCopiedDoc(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
            {tr('adminDatabase')} & {tr('adminTabAudit')}
          </h2>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-2)' }}>
            Inspect and update saved records safely. Every change is added to the Activity Log.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className={`parry-btn ${subTab === 'collections' ? 'parry-btn-primary' : ''}`}
            style={{ height: 34 }}
            onClick={() => setSubTab('collections')}
          >
            Collections (8)
          </button>
          <button
            type="button"
            className={`parry-btn ${subTab === 'audit' ? 'parry-btn-primary' : ''}`}
            style={{ height: 34 }}
            onClick={() => setSubTab('audit')}
          >
            {tr('adminTabAudit')} ({logs.length})
          </button>
        </div>
      </div>

      {subTab === 'audit' ? (
        <section className="parry-surface" style={{ padding: 'clamp(16px, 3vw, 22px)', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {auditColDenied ? (
            <div
              className="parry-surface-low"
              style={{ padding: 14, borderRadius: 12, display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13 }}
            >
              <span style={{ color: 'var(--status-warn)', flexShrink: 0, marginTop: 2 }}>
                <IconAlertCircle size={16} />
              </span>
              <div style={{ color: 'var(--ink-2)', lineHeight: 1.55 }}>
                <strong style={{ color: 'var(--ink)' }}>{tr('adminSetupBannerTitle')}:</strong> Activity Log could not be
                read because Firestore security rules need to be published. See{' '}
                <code className="tabular">docs/FIREBASE-CONSOLE-SETUP.md</code> and verify{' '}
                <code className="tabular">/admins/{userUid || '{uid}'}</code> has{' '}
                <code className="tabular">role: &quot;FOUNDER&quot;</code>.
              </div>
            </div>
          ) : logs.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>No founder activity recorded yet.</div>
          ) : (
            logs.map((l) => (
              <div
                key={l.id}
                className="tabular"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  gap: '6px 12px',
                  padding: 12,
                  borderRadius: 12,
                  backgroundColor: 'var(--s-low)',
                  fontSize: 12.5,
                  overflowWrap: 'anywhere',
                }}
              >
                <span style={{ minWidth: 0, flex: '1 1 220px' }}>
                  <strong>{l.action}</strong> · {l.target} —{' '}
                  <span style={{ color: 'var(--ink-2)' }}>{l.detail}</span>
                </span>
                <span style={{ color: 'var(--ink-2)', flexShrink: 0 }}>
                  {typeof l.timestamp === 'string' ? l.timestamp.slice(0, 19) : '—'}
                </span>
              </div>
            ))
          )}
        </section>
      ) : (
        <div className="parry-grid-12">
          {/* Collection List */}
          <aside
            className="parry-surface-low col-span-4"
            style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6, height: 'fit-content' }}
          >
            {DB_COLLECTIONS.map((col) => {
              const meta = COLLECTION_META[col];
              const denied = permissionDeniedCols.includes(col);
              return (
                <button
                  key={col}
                  type="button"
                  className={`parry-btn ${activeCol === col ? 'parry-btn-primary' : 'parry-btn-ghost'}`}
                  style={{
                    justifyContent: 'space-between',
                    height: 'auto',
                    minHeight: 38,
                    padding: '7px 12px',
                    width: '100%',
                    textAlign: 'left',
                  }}
                  onClick={() => {
                    setActiveCol(col);
                    setSelectedId(null);
                  }}
                >
                  <span style={{ fontSize: 12.5, fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {meta.label}
                  </span>
                  <span className="tabular" style={{ fontSize: 11.5, flexShrink: 0 }}>
                    {denied ? 'Locked' : dbDocs[col].length}
                  </span>
                </button>
              );
            })}
          </aside>

          {/* Document Inspector & Safe Editor */}
          <section
            className="parry-surface col-span-8"
            style={{ padding: 'clamp(16px, 3vw, 22px)', display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14.5 }}>{COLLECTION_META[activeCol].label}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{COLLECTION_META[activeCol].desc}</div>
              </div>
              <span className="parry-badge tabular">{activeCol}</span>
            </div>

            {activeColDenied && (
              <div
                className="parry-surface-low"
                style={{
                  padding: 12,
                  borderRadius: 12,
                  borderColor: 'var(--status-warn)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  fontSize: 12.5,
                  color: 'var(--ink-2)',
                  lineHeight: 1.5,
                }}
              >
                <span style={{ color: 'var(--status-warn)', flexShrink: 0, marginTop: 1 }}>
                  <IconAlertCircle size={15} />
                </span>
                <div>
                  Access to <code className="tabular">{activeCol}</code> was blocked by Firestore rules. Publish{' '}
                  <code className="tabular">firestore.rules</code> and confirm your Founder record in{' '}
                  <code className="tabular">docs/FIREBASE-CONSOLE-SETUP.md</code>.
                </div>
              </div>
            )}

            <input
              type="text"
              className="parry-input"
              placeholder={`Search records in ${COLLECTION_META[activeCol].label}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {list.slice(0, 20).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`parry-btn tabular ${selectedDoc?.id === d.id ? 'parry-btn-tonal' : ''}`}
                  style={{ height: 30, padding: '0 10px', fontSize: 11.5, maxWidth: '100%' }}
                  onClick={() => setSelectedId(d.id)}
                >
                  {d.id.slice(0, 22)}
                </button>
              ))}
            </div>

            {statusMsg && <div style={{ fontSize: 12.5, color: 'var(--status-active)' }}>{statusMsg}</div>}
            {errorMsg && <div style={{ fontSize: 12.5, color: 'var(--status-danger)' }}>{errorMsg}</div>}

            {selectedDoc ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <span className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-2)', overflowWrap: 'anywhere' }}>
                    {activeCol} / <strong style={{ color: 'var(--ink)' }}>{selectedDoc.id}</strong>
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    <button
                      type="button"
                      className="parry-btn"
                      style={{ height: 32, fontSize: 12 }}
                      onClick={() => void handleCopyJson()}
                    >
                      {copiedDoc ? <IconCheck size={13} /> : <IconCopy size={13} />}
                      <span>{copiedDoc ? tr('supportCopied') : 'Copy JSON'}</span>
                    </button>

                    {!editing ? (
                      <button
                        type="button"
                        className="parry-btn"
                        style={{ height: 32, fontSize: 12 }}
                        onClick={() => setEditing(true)}
                      >
                        Edit JSON
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          className="parry-btn parry-btn-primary"
                          style={{ height: 32, fontSize: 12 }}
                          onClick={() => void handleSave()}
                        >
                          <IconCheck size={13} />
                          <span>Save changes</span>
                        </button>
                        <button
                          type="button"
                          className="parry-btn"
                          style={{ height: 32, fontSize: 12 }}
                          onClick={() => {
                            setEditing(false);
                            setDraftJson(JSON.stringify(selectedDoc.data, null, 2));
                          }}
                        >
                          Cancel
                        </button>
                      </>
                    )}

                    {activeCol !== 'admin_audit_logs' && !confirmDelete && (
                      <button
                        type="button"
                        className="parry-btn parry-btn-danger"
                        style={{ height: 32, fontSize: 12 }}
                        onClick={() => setConfirmDelete(true)}
                      >
                        <IconTrash size={13} />
                        <span>Delete</span>
                      </button>
                    )}
                    {confirmDelete && (
                      <button
                        type="button"
                        disabled={busy}
                        className="parry-btn parry-btn-danger"
                        style={{ height: 32, fontSize: 12 }}
                        onClick={() => void handleDelete()}
                      >
                        Confirm delete
                      </button>
                    )}
                  </div>
                </div>

                {editing ? (
                  <textarea
                    data-no-track="true"
                    className="parry-textarea tabular"
                    value={draftJson}
                    onChange={(e) => setDraftJson(e.target.value)}
                    style={{ minHeight: 280, fontSize: 12 }}
                  />
                ) : (
                  <pre
                    className="tabular"
                    style={{
                      margin: 0,
                      padding: 16,
                      borderRadius: 12,
                      backgroundColor: 'var(--s-low)',
                      border: '1px solid var(--hairline)',
                      fontSize: 12,
                      overflowX: 'auto',
                      maxHeight: 340,
                      maxWidth: '100%',
                    }}
                  >
                    {JSON.stringify(selectedDoc.data, null, 2)}
                  </pre>
                )}
              </>
            ) : !activeColDenied ? (
              <div style={{ fontSize: 13, color: 'var(--ink-2)', padding: 12 }}>
                No records found in {COLLECTION_META[activeCol].label}.
              </div>
            ) : null}
          </section>
        </div>
      )}
    </div>
  );
}
