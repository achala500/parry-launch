import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { AlertCircle, Download, RefreshCw, X } from 'lucide-react';
import type { Locale, UpdateUrgency } from '@parry/shared';
import { openExternalInstallerUrl, type UpdateInfo } from '../bridge';
import { createV3Translator } from '../v3Labels';

interface UpdaterBannerProps {
  visibleVersion: string;
  releaseNotes: string;
  urgency: UpdateUrgency;
  nativeUpdate: UpdateInfo | null;
  locale: Locale;
  onDismiss: () => void;
}

export function UpdaterBanner({
  visibleVersion,
  releaseNotes,
  urgency,
  nativeUpdate,
  locale,
  onDismiss,
}: UpdaterBannerProps) {
  const v3 = useMemo(() => createV3Translator(locale), [locale]);
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);

  const handleInstall = async () => {
    setBusy(true);
    try {
      if (nativeUpdate) {
        await nativeUpdate.install((progress) => setPct(progress));
      } else {
        await openExternalInstallerUrl(
          `https://github.com/achala500/parry-launch/releases/download/v${visibleVersion}/PARRY_${visibleVersion}_x64-setup.exe`,
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const isCritical = urgency === 'critical';

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      style={{
        margin: '10px 24px 0',
        padding: '10px 14px',
        borderRadius: 14,
        backgroundColor: isCritical ? 'var(--status-warn-tonal)' : 'var(--accent-tonal)',
        border: `1px solid ${isCritical ? 'var(--status-warn)' : 'var(--accent-border)'}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        flexWrap: 'wrap',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 260px' }}>
        <span style={{ color: isCritical ? 'var(--status-warn)' : 'var(--accent-text)', display: 'flex', flexShrink: 0 }}>
          {isCritical ? <AlertCircle size={16} /> : <Download size={16} />}
        </span>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>
              {isCritical ? v3('updateBannerCritical') : v3('updateBannerRecommended')}
            </span>
            <span className="parry-badge parry-badge-accent tabular" style={{ height: 20, fontSize: 11 }}>
              v{visibleVersion}
            </span>
          </div>
          {releaseNotes && (
            <div
              style={{
                fontSize: 12,
                color: 'var(--ink-2)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: 640,
              }}
            >
              {releaseNotes}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          type="button"
          className="parry-btn parry-btn-primary"
          disabled={busy}
          onClick={() => void handleInstall()}
          style={{ height: 32, padding: '0 12px', fontSize: 12.5 }}
        >
          <RefreshCw size={13} />
          <span>{busy ? `${pct}%` : v3('downloadAndRestart')}</span>
        </button>
        {!isCritical && (
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            onClick={onDismiss}
            style={{ width: 28, height: 28, padding: 0 }}
            aria-label={v3('laterBtn')}
          >
            <X size={14} />
          </button>
        )}
      </div>
    </motion.div>
  );
}
