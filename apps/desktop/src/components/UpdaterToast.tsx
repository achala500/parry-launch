import { useState } from 'react';
import { IconClose, IconDownload, type TranslationKey } from '@parry/shared';
import type { UpdateInfo } from '../bridge';

interface UpdaterToastProps {
  update: UpdateInfo | null;
  t: (key: TranslationKey) => string;
  onDismiss: () => void;
}

export function UpdaterToast({ update, t, onDismiss }: UpdaterToastProps) {
  const [installing, setInstalling] = useState(false);
  const [progress, setProgress] = useState(0);

  if (!update) return null;

  const handleInstall = async () => {
    setInstalling(true);
    try {
      await update.install((pct) => setProgress(pct));
    } catch {
      setInstalling(false);
    }
  };

  return (
    <div
      className="parry-surface parry-enter"
      style={{
        position: 'fixed',
        right: 20,
        bottom: 20,
        zIndex: 85,
        width: 340,
        padding: 14,
        boxShadow: '0 16px 36px rgba(0,0,0,0.34)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconDownload size={16} />
          <span style={{ fontWeight: 600, fontSize: 13 }}>
            {t('updateAvailable')} · v{update.version}
          </span>
        </div>
        <button
          type="button"
          className="parry-btn parry-btn-ghost"
          onClick={onDismiss}
          style={{ width: 28, height: 28, padding: 0 }}
          aria-label="Close"
        >
          <IconClose size={14} />
        </button>
      </div>

      <p style={{ margin: '6px 0 10px', fontSize: 12, color: 'var(--ink-2)' }}>{update.notes}</p>

      {installing && (
        <div
          style={{
            height: 6,
            borderRadius: 9999,
            backgroundColor: 'var(--s-high)',
            overflow: 'hidden',
            marginBottom: 10,
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${progress}%`,
              backgroundColor: 'var(--accent)',
              transition: 'width 180ms var(--ease-effect)',
            }}
          />
        </div>
      )}

      <button
        type="button"
        className="parry-btn parry-btn-primary"
        disabled={installing}
        onClick={() => void handleInstall()}
        style={{ width: '100%', height: 36 }}
      >
        {installing ? `${progress}%` : t('restartAndUpdate')}
      </button>
    </div>
  );
}
