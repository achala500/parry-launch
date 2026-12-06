import { useEffect, useState } from 'react';
import type { TranslateFn, TranslationKey } from './i18n';
import { IconClose, IconCookie, IconLock, IconSliders } from './icons';
import type { CookiePreferences } from './types';

function translate(
  t: TranslateFn | undefined,
  key: TranslationKey,
  fallback: string,
): string {
  if (!t) return fallback;
  try {
    const val = t(key);
    if (typeof val === 'string' && val.trim().length > 0 && val !== key) {
      return val;
    }
  } catch {
    // ignore missing translation key
  }
  return fallback;
}

export interface ConsentBannerProps {
  visible: boolean;
  t: TranslateFn;
  onAllow: () => void;
  onEssential: () => void;
  onCustomize?: () => void;
}

export function ConsentBanner({
  visible,
  t,
  onAllow,
  onEssential,
  onCustomize,
}: ConsentBannerProps) {
  if (!visible) return null;

  return (
    <aside
      role="dialog"
      aria-label={translate(t, 'consentTitle', 'Help improve PARRY')}
      data-no-track="true"
      className="parry-surface parry-enter"
      style={{
        position: 'fixed',
        left: 20,
        bottom: 20,
        zIndex: 90,
        maxWidth: 430,
        width: 'calc(100vw - 40px)',
        padding: 18,
        boxShadow: '0 20px 48px rgba(0, 0, 0, 0.38)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: 'var(--accent-tonal)',
            color: 'var(--accent-text)',
            border: '1px solid var(--accent-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <IconCookie size={18} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>
            {translate(t, 'consentTitle', 'Help improve PARRY')}
          </div>
          <p
            style={{
              margin: '6px 0 14px',
              fontSize: 12.5,
              color: 'var(--ink-2)',
              lineHeight: 1.55,
            }}
          >
            {translate(
              t,
              'consentBody',
              'Allow basic usage patterns and error reports so we can make PARRY smoother to use. We never record what you type, passwords, or form entries.',
            )}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="parry-btn parry-btn-primary"
              data-track-id="consent-allow-all"
              onClick={onAllow}
              style={{ fontSize: 12.5, height: 36, padding: '0 14px' }}
            >
              {translate(t, 'consentAllow', 'Accept all')}
            </button>
            <button
              type="button"
              className="parry-btn"
              data-track-id="consent-essential-only"
              onClick={onEssential}
              style={{ fontSize: 12.5, height: 36, padding: '0 14px' }}
            >
              {translate(t, 'consentEssential', 'Essential only')}
            </button>
            {onCustomize && (
              <button
                type="button"
                className="parry-btn parry-btn-ghost"
                data-track-id="consent-customize"
                onClick={onCustomize}
                style={{ fontSize: 12.5, height: 36, padding: '0 12px' }}
              >
                <IconSliders size={14} />
                <span>{translate(t, 'cookieSettings', 'Cookie Preferences')}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}

export interface CookiePreferencesModalProps {
  open: boolean;
  preferences: CookiePreferences;
  t: TranslateFn;
  onSave: (next: { preferences: boolean; analytics: boolean }) => void;
  onClose: () => void;
}

export function CookiePreferencesModal({
  open,
  preferences,
  t,
  onSave,
  onClose,
}: CookiePreferencesModalProps) {
  const [prefsEnabled, setPrefsEnabled] = useState<boolean>(preferences.preferences);
  const [analyticsEnabled, setAnalyticsEnabled] = useState<boolean>(preferences.analytics);

  useEffect(() => {
    if (!open) return;
    setPrefsEnabled(preferences.preferences);
    setAnalyticsEnabled(preferences.analytics);
  }, [open, preferences.preferences, preferences.analytics]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="presentation"
      data-no-track="true"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 110,
        backgroundColor: 'rgba(9, 10, 13, 0.74)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={translate(t, 'cookieModalTitle', 'Cookie preferences')}
        className="parry-surface parry-enter"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 520,
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.48)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div
              style={{
                width: 38,
                height: 38,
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
              <IconCookie size={18} />
            </div>
            <div>
              <h2 className="display-tight" style={{ margin: 0, fontSize: 18, fontWeight: 600, color: 'var(--ink)' }}>
                {translate(t, 'cookieModalTitle', 'Cookie preferences')}
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>
                {translate(
                  t,
                  'cookieModalSub',
                  'Choose which optional cookies and diagnostics you want to allow. Essential storage stays active so sign-in and settings work reliably.',
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            aria-label={translate(t, 'closeLabel', 'Close')}
            onClick={onClose}
            style={{ width: 34, height: 34, padding: 0, flexShrink: 0 }}
          >
            <IconClose size={16} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Essential */}
          <div
            className="parry-surface-low"
            style={{
              padding: 14,
              borderRadius: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)' }}>
                  {translate(t, 'cookieEssentialTitle', 'Essential')}
                </span>
                <span className="parry-badge parry-badge-active" style={{ height: 20, fontSize: 11 }}>
                  <IconLock size={11} />
                  <span>{translate(t, 'bootReady', 'Active')}</span>
                </span>
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45 }}>
                {translate(
                  t,
                  'cookieEssentialDesc',
                  'Required for signing in, security checks, and remembering your privacy choice.',
                )}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={true}
              aria-label={translate(t, 'cookieEssentialTitle', 'Essential')}
              data-checked="true"
              disabled
              className="parry-switch"
              style={{ opacity: 0.72, cursor: 'default' }}
            >
              <span className="parry-switch-thumb" />
            </button>
          </div>

          {/* Preferences */}
          <div
            className="parry-surface-low"
            style={{
              padding: 14,
              borderRadius: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)' }}>
                {translate(t, 'cookiePrefsTitle', 'Preferences')}
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45 }}>
                {translate(
                  t,
                  'cookiePrefsDesc',
                  'Remembers your chosen language, dark or light theme, and accent style.',
                )}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefsEnabled}
              aria-label={translate(t, 'cookiePrefsTitle', 'Preferences')}
              data-checked={prefsEnabled}
              className="parry-switch"
              onClick={() => setPrefsEnabled((prev) => !prev)}
            >
              <span className="parry-switch-thumb" />
            </button>
          </div>

          {/* Analytics */}
          <div
            className="parry-surface-low"
            style={{
              padding: 14,
              borderRadius: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink)' }}>
                {translate(t, 'cookieAnalyticsTitle', 'Usage diagnostics')}
              </div>
              <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45 }}>
                {translate(
                  t,
                  'cookieAnalyticsDesc',
                  'Shares anonymous feature usage and crash signals so we can smooth out issues. Never reads what you type.',
                )}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={analyticsEnabled}
              aria-label={translate(t, 'cookieAnalyticsTitle', 'Usage diagnostics')}
              data-checked={analyticsEnabled}
              className="parry-switch"
              onClick={() => setAnalyticsEnabled((prev) => !prev)}
            >
              <span className="parry-switch-thumb" />
            </button>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 8,
            paddingTop: 6,
            borderTop: '1px solid var(--hairline)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="parry-btn"
              data-track-id="cookie-modal-essential-only"
              onClick={() => {
                onSave({ preferences: false, analytics: false });
                onClose();
              }}
            >
              {translate(t, 'cookieEssentialOnly', 'Essential only')}
            </button>
            <button
              type="button"
              className="parry-btn parry-btn-tonal"
              data-track-id="cookie-modal-accept-all"
              onClick={() => {
                onSave({ preferences: true, analytics: true });
                onClose();
              }}
            >
              {translate(t, 'cookieAcceptAll', 'Accept all')}
            </button>
          </div>

          <button
            type="button"
            className="parry-btn parry-btn-primary"
            data-track-id="cookie-modal-save"
            onClick={() => {
              onSave({ preferences: prefsEnabled, analytics: analyticsEnabled });
              onClose();
            }}
          >
            {translate(t, 'cookieSave', 'Save preferences')}
          </button>
        </div>
      </div>
    </div>
  );
}
