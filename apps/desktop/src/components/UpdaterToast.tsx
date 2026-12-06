import { useMemo, useState } from 'react';
import {
  IconClose,
  IconDownload,
  formatLocaleNumber,
  type Locale,
  type TranslateFn,
} from '@parry/shared';
import type { UpdateInfo } from '../bridge';
import { createDesktopExtraTranslator } from '../desktopI18n';

interface UpdaterToastProps {
  update: UpdateInfo | null;
  locale: Locale;
  t: TranslateFn;
  onDismiss: () => void;
}

export function UpdaterToast({ update, locale, t, onDismiss }: UpdaterToastProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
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
        width: 356,
        padding: 16,
        boxShadow: '0 18px 40px rgba(0,0,0,0.42)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconDownload size={16} />
          <span className="tabular" style={{ fontWeight: 600, fontSize: 13 }}>
            {t('updateAvailable')} · v{update.version}
          </span>
        </div>
        <button
          type="button"
          className="parry-btn parry-btn-ghost"
          onClick={onDismiss}
          style={{ width: 28, height: 28, padding: 0 }}
          aria-label={t('closeLabel')}
        >
          <IconClose size={14} />
        </button>
      </div>

      <p style={{ margin: '6px 0 12px', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
        {update.notes}
      </p>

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
        data-track-id="updater-restart-install"
        onClick={() => void handleInstall()}
        style={{ width: '100%', height: 36 }}
      >
        {installing
          ? `${dx('downloadingLabel')} · ${formatLocaleNumber(locale, progress, 0)}%`
          : t('restartAndUpdate')}
      </button>
    </div>
  );
}
