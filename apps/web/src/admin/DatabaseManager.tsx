import { useEffect, useState } from 'react';
import { IconCheck, IconTrash, type AuditLogEntry } from '@parry/shared';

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

export interface RawDocRecord {
  id: string;
  data: Record<string, unknown>;
}

interface DatabaseManagerProps {
  dbDocs: Record<DbCollectionName, RawDocRecord[]>;
  logs: AuditLogEntry[];
  onSaveDocument: (col: DbCollectionName, docId: string, parsed: Record<string, unknown>) => Promise<void>;
  onDeleteDocument: (col: DbCollectionName, docId: string) => Promise<void>;
}

export function DatabaseManager({
  dbDocs,
  logs,
  onSaveDocument,
  onDeleteDocument,
}: DatabaseManagerProps) {
  const [subTab, setSubTab] = useState<'collections' | 'audit'>('collections');
  const [activeCol, setActiveCol] = useState<DbCollectionName>('users');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftJson, setDraftJson] = useState('');
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const list = dbDocs[activeCol].filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return item.id.toLowerCase().includes(q) || JSON.stringify(item.data).toLowerCase().includes(q);
  });

  const selectedDoc = list.find((d) => d.id === selectedId) ?? list[0] ?? null;

  useEffect(() => {
    setDraftJson(selectedDoc ? JSON.stringify(selectedDoc.data, null, 2) : '');
    setEditing(false);
    setConfirmDelete(false);
    setStatusMsg(null);
    setErrorMsg(null);
  }, [selectedDoc?.id, activeCol]);

  const handleSave = async () => {
    if (!selectedDoc) return;
    setErrorMsg(null);
    setStatusMsg(null);
    let parsed: Record<string, unknown>;
    try {
      const val = JSON.parse(draftJson);
      if (!val || typeof val !== 'object' || Array.isArray(val)) {
        throw new Error('Document must be a valid JSON object.');
      }
      parsed = val as Record<string, unknown>;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid JSON syntax.');
      return;
    }

    setBusy(true);
    try {
      await onSaveDocument(activeCol, selectedDoc.id, parsed);
      setEditing(false);
      setStatusMsg('Document saved and logged.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save document.');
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
      setStatusMsg('Document deleted and logged.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete document.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Data & Activity Log</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--ink-2)' }}>
            Inspect and manage live Firestore records with automatic change logging.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className={`parry-btn ${subTab === 'collections' ? 'parry-btn-primary' : ''}`} style={{ height: 34 }} onClick={() => setSubTab('collections')}>
            Collections (8)
          </button>
          <button type="button" className={`parry-btn ${subTab === 'audit' ? 'parry-btn-primary' : ''}`} style={{ height: 34 }} onClick={() => setSubTab('audit')}>
            Activity Log ({logs.length})
          </button>
        </div>
      </div>

      {subTab === 'audit' ? (
        <section className="parry-surface" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {logs.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>No founder activity recorded yet.</div>
          ) : (
            logs.map((l) => (
              <div key={l.id} className="tabular" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: 12, borderRadius: 12, backgroundColor: 'var(--s-low)', fontSize: 12.5 }}>
                <span><strong>{l.action}</strong> · {l.target} — <span style={{ color: 'var(--ink-2)' }}>{l.detail}</span></span>
                <span style={{ color: 'var(--ink-2)', flexShrink: 0 }}>{l.timestamp.slice(0, 19)}</span>
              </div>
            ))
          )}
        </section>
      ) : (
        <div className="parry-grid-12">
          {/* Collection List */}
          <aside className="parry-surface-low col-span-4" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 6, height: 'fit-content' }}>
            {DB_COLLECTIONS.map((col) => (
              <button
                key={col}
                type="button"
                className={`parry-btn ${activeCol === col ? 'parry-btn-primary' : 'parry-btn-ghost'}`}
                style={{ justifyContent: 'space-between', height: 36 }}
                onClick={() => {
                  setActiveCol(col);
                  setSelectedId(null);
                }}
              >
                <span className="tabular" style={{ fontSize: 12 }}>{col}</span>
                <span className="tabular" style={{ fontSize: 11.5 }}>{dbDocs[col].length}</span>
              </button>
            ))}
          </aside>

          {/* Document Inspector & Safe Editor */}
          <section className="parry-surface col-span-8" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <input
              type="text"
              className="parry-input"
              placeholder={`Search records in ${activeCol}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {list.slice(0, 20).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  className={`parry-btn tabular ${selectedDoc?.id === d.id ? 'parry-btn-tonal' : ''}`}
                  style={{ height: 30, padding: '0 10px', fontSize: 11.5 }}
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
                  <span className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>
                    {activeCol} / <strong style={{ color: 'var(--ink)' }}>{selectedDoc.id}</strong>
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {!editing ? (
                      <button type="button" className="parry-btn" style={{ height: 32, fontSize: 12 }} onClick={() => setEditing(true)}>
                        Edit JSON
                      </button>
                    ) : (
                      <>
                        <button type="button" disabled={busy} className="parry-btn parry-btn-primary" style={{ height: 32, fontSize: 12 }} onClick={() => void handleSave()}>
                          <IconCheck size={13} />
                          Save changes
                        </button>
                        <button type="button" className="parry-btn" style={{ height: 32, fontSize: 12 }} onClick={() => { setEditing(false); setDraftJson(JSON.stringify(selectedDoc.data, null, 2)); }}>
                          Cancel
                        </button>
                      </>
                    )}

                    {activeCol !== 'admin_audit_logs' && !confirmDelete && (
                      <button type="button" className="parry-btn parry-btn-danger" style={{ height: 32, fontSize: 12 }} onClick={() => setConfirmDelete(true)}>
                        <IconTrash size={13} />
                        Delete
                      </button>
                    )}
                    {confirmDelete && (
                      <button type="button" disabled={busy} className="parry-btn parry-btn-danger" style={{ height: 32, fontSize: 12 }} onClick={() => void handleDelete()}>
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
                    style={{ minHeight: 300, fontSize: 12 }}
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
                    }}
                  >
                    {JSON.stringify(selectedDoc.data, null, 2)}
                  </pre>
                )}
              </>
            ) : (
              <div style={{ fontSize: 13, color: 'var(--ink-2)', padding: 16 }}>
                No records found in {activeCol}.
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
