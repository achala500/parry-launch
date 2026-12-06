import { IconShield } from './icons';
import type { TranslationKey } from './i18n';

interface ConsentBannerProps {
  visible: boolean;
  t: (key: TranslationKey) => string;
  onAllow: () => void;
  onEssential: () => void;
}

export function ConsentBanner({ visible, t, onAllow, onEssential }: ConsentBannerProps) {
  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-label={t('consentTitle')}
      data-no-track="true"
      className="parry-surface parry-enter"
      style={{
        position: 'fixed',
        right: 20,
        bottom: 20,
        zIndex: 90,
        maxWidth: 460,
        width: 'calc(100vw - 40px)',
        padding: 16,
        boxShadow: '0 18px 42px rgba(0, 0, 0, 0.36)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: 'var(--accent-tonal)',
            color: 'var(--accent)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <IconShield size={18} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>
            {t('consentTitle')}
          </div>
          <p style={{ margin: '6px 0 12px', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.5 }}>
            {t('consentBody')}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="parry-btn parry-btn-primary"
              onClick={onAllow}
              style={{ fontSize: 12.5, height: 36 }}
            >
              {t('consentAllow')}
            </button>
            <button
              type="button"
              className="parry-btn"
              onClick={onEssential}
              style={{ fontSize: 12.5, height: 36 }}
            >
              {t('consentEssential')}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
