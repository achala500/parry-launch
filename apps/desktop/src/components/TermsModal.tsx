import { useEffect } from 'react';
import {
  IconCheck,
  IconClose,
  IconFileText,
  LanguageSwitcher,
  TOS_VERSION,
  formatLocaleDate,
  getTermsSections,
  type Locale,
  type TranslateFn,
} from '@parry/shared';

interface TermsModalProps {
  open: boolean;
  blocking: boolean;
  locale: Locale;
  acceptedAt?: string | null;
  t: TranslateFn;
  onChangeLocale: (next: Locale) => void;
  onAccept: () => void;
  onClose?: () => void;
}

export function TermsModal({
  open,
  blocking,
  locale,
  acceptedAt,
  t,
  onChangeLocale,
  onAccept,
  onClose,
}: TermsModalProps) {
  useEffect(() => {
    if (!open || blocking || !onClose) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, blocking, onClose]);

  if (!open) return null;

  const sections = getTermsSections(t);

  return (
    <div
      role="presentation"
      data-no-track="true"
      onClick={() => {
        if (!blocking && onClose) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95,
        backgroundColor: 'rgba(9, 10, 13, 0.84)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('tosModalTitle')}
        className="parry-surface parry-enter"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 640,
          maxHeight: '88vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.5)',
        }}
      >
        <div
          style={{
            padding: '20px 24px 16px',
            borderBottom: '1px solid var(--hairline)',
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 14,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0, flex: 1 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: 'var(--accent-tonal)',
                color: 'var(--accent-text)',
                border: '1px solid var(--accent-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <IconFileText size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h2 className="display-tight" style={{ margin: 0, fontSize: 19, fontWeight: 700, color: 'var(--ink)' }}>
                  {t('tosModalTitle')}
                </h2>
                <span className="parry-badge parry-badge-accent tabular" style={{ height: 22, fontSize: 11 }}>
                  {t('tosVersionLabel')}: {TOS_VERSION}
                </span>
                {!blocking && (
                  <span className="parry-badge parry-badge-active" style={{ height: 22, fontSize: 11 }}>
                    <IconCheck size={12} />
                    <span>
                      {t('tosAcceptedBadge')}
                      {acceptedAt ? ` · ${formatLocaleDate(locale, acceptedAt)}` : ''}
                    </span>
                  </span>
                )}
              </div>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>
                {t('tosModalSub')}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <LanguageSwitcher
              locale={locale}
              onChange={onChangeLocale}
              compact
              ariaLabel={t('languageLabel')}
            />
            {!blocking && onClose && (
              <button
                type="button"
                className="parry-btn parry-btn-ghost"
                aria-label={t('closeLabel')}
                onClick={onClose}
                style={{ width: 34, height: 34, padding: 0 }}
              >
                <IconClose size={16} />
              </button>
            )}
          </div>
        </div>

        <div
          style={{
            padding: '18px 24px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          {sections.map((sec) => (
            <section
              key={sec.id}
              className="parry-surface-low"
              style={{
                padding: '14px 16px',
                borderRadius: 14,
              }}
            >
              <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--ink)' }}>
                {sec.title}
              </h3>
              <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.55 }}>
                {sec.body}
              </p>
            </section>
          ))}
        </div>

        <div
          style={{
            padding: '14px 24px',
            borderTop: '1px solid var(--hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10,
            backgroundColor: 'var(--s-low)',
          }}
        >
          {blocking ? (
            <button
              type="button"
              className="parry-btn parry-btn-primary parry-btn-lg"
              data-track-id="tos-accept-continue"
              onClick={onAccept}
            >
              <IconCheck size={16} />
              <span>{t('tosAcceptContinue')}</span>
            </button>
          ) : (
            <button
              type="button"
              className="parry-btn parry-btn-primary"
              data-track-id="tos-close-review"
              onClick={onClose}
            >
              {t('tosClose')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
