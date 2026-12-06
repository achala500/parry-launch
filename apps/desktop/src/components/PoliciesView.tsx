import React, { useState } from 'react';
import {
  IconCpu,
  IconPlus,
  IconRefresh,
  IconShield,
  IconTrash,
  formatLocaleNumber,
  type EnforcementPolicy,
  type Locale,
  type ProcessEntry,
  type SessionDifficulty,
  type TranslateFn,
} from '@parry/shared';

interface PoliciesViewProps {
  policies: EnforcementPolicy[];
  processes: ProcessEntry[];
  scanning: boolean;
  locale: Locale;
  t: TranslateFn;
  onSavePolicy: (policy: EnforcementPolicy) => void;
  onDeletePolicy: (id: string) => void;
  onScanProcesses: () => void;
}

export function PoliciesView({
  policies,
  processes,
  scanning,
  locale,
  t,
  onSavePolicy,
  onDeletePolicy,
  onScanProcesses,
}: PoliciesViewProps) {
  const [selectedId, setSelectedId] = useState<string>(policies[0]?.id ?? '');
  const active = policies.find((p) => p.id === selectedId) ?? policies[0];

  const [draftName, setDraftName] = useState(active?.name ?? t('createPolicy'));
  const [draftDifficulty, setDraftDifficulty] = useState<SessionDifficulty>(
    active?.difficulty ?? 'timeout',
  );
  const [draftProcs, setDraftProcs] = useState((active?.blockedProcesses ?? []).join(', '));
  const [draftRec, setDraftRec] = useState(active?.recoveryIntervalSec ?? 300);

  const selectPolicy = (p: EnforcementPolicy) => {
    setSelectedId(p.id);
    setDraftName(p.name);
    setDraftDifficulty(p.difficulty);
    setDraftProcs(p.blockedProcesses.join(', '));
    setDraftRec(p.recoveryIntervalSec);
  };

  const handleCreate = () => {
    const created: EnforcementPolicy = {
      id: `pol-${Date.now()}`,
      name: t('createPolicy'),
      difficulty: 'timeout',
      blockedProcesses: ['Discord.exe', 'Steam.exe'],
      waitingRoomSec: 6,
      recoveryIntervalSec: 300,
      enabled: true,
      updatedAt: new Date().toISOString(),
    };
    onSavePolicy(created);
    selectPolicy(created);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active) return;
    onSavePolicy({
      ...active,
      name: draftName.trim() || t('policyLabel'),
      difficulty: draftDifficulty,
      blockedProcesses: draftProcs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      waitingRoomSec: 6,
      recoveryIntervalSec: Math.max(60, Math.min(1800, draftRec)),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="parry-grid-12 parry-enter">
      <section
        className="parry-surface col-span-7"
        style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h2 className="display-tight" style={{ margin: 0, fontSize: 19, fontWeight: 600 }}>
            {t('policiesTitle')}
          </h2>
          <button
            type="button"
            className="parry-btn parry-btn-tonal"
            data-track-id="policies-create"
            onClick={handleCreate}
          >
            <IconPlus size={15} />
            {t('createPolicy')}
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {policies.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`parry-btn ${p.id === active?.id ? 'parry-btn-primary' : ''}`}
              style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
              onClick={() => selectPolicy(p)}
            >
              <IconShield size={14} />
              {p.name}
            </button>
          ))}
        </div>

        {active && (
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 180px', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                  {t('policyName')}
                </label>
                <input
                  type="text"
                  data-no-track="true"
                  className="parry-input"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                  {t('difficultyLabel')}
                </label>
                <select
                  data-no-track="true"
                  className="parry-select"
                  value={draftDifficulty}
                  onChange={(e) => setDraftDifficulty(e.target.value as SessionDifficulty)}
                >
                  <option value="standard">{t('difficultyStandard')}</option>
                  <option value="timeout">{t('difficultyTimeout')}</option>
                  <option value="deep_focus">{t('difficultyDeepFocus')}</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                {t('blockedProcesses')}
              </label>
              <textarea
                data-no-track="true"
                className="parry-textarea tabular"
                value={draftProcs}
                onChange={(e) => setDraftProcs(e.target.value)}
                style={{ minHeight: 76 }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                {t('recoveryIntervalSec')}
              </label>
              <input
                type="number"
                data-no-track="true"
                className="parry-input tabular"
                value={draftRec}
                onChange={(e) => setDraftRec(Number(e.target.value) || 300)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8 }}>
              {policies.length > 1 ? (
                <button
                  type="button"
                  className="parry-btn parry-btn-danger"
                  onClick={() => onDeletePolicy(active.id)}
                >
                  <IconTrash size={15} />
                  {t('deletePolicy')}
                </button>
              ) : (
                <span />
              )}
              <button type="submit" className="parry-btn parry-btn-primary" data-track-id="policies-save">
                {t('savePolicy')}
              </button>
            </div>
          </form>
        )}
      </section>

      <aside
        className="parry-surface-low col-span-5"
        style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            <IconCpu size={18} />
            <span>{t('processShieldTitle')}</span>
          </div>
          <button
            type="button"
            className="parry-btn parry-btn-primary"
            disabled={scanning}
            data-track-id="policies-scan-processes"
            onClick={onScanProcesses}
            style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
          >
            <IconRefresh size={14} />
            {scanning ? t('scanning') : t('scanProcesses')}
          </button>
        </div>

        {processes.length === 0 ? (
          <div
            style={{
              padding: 20,
              borderRadius: 14,
              border: '1px dashed var(--hairline-strong)',
              color: 'var(--ink-2)',
              fontSize: 13,
            }}
          >
            {t('noProcessesScanned')}
          </div>
        ) : (
          <div style={{ maxHeight: 360, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {processes.map((proc) => (
              <div
                key={`${proc.pid}-${proc.name}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  borderRadius: 10,
                  backgroundColor: 'var(--s)',
                  border: '1px solid var(--hairline)',
                  fontSize: 12.5,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {proc.name}
                  </div>
                  <div className="tabular" style={{ fontSize: 11, color: 'var(--ink-2)' }}>
                    {formatLocaleNumber(locale, proc.memoryMb, 1)} MB
                  </div>
                </div>
                <span className={`parry-badge ${proc.shielded ? 'parry-badge-warn' : 'parry-badge-active'}`}>
                  {proc.shielded ? t('intercepted') : t('monitored')}
                </span>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
