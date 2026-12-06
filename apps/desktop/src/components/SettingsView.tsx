import { useMemo, useState } from 'react';
import {
  IconCheck,
  IconDownload,
  IconFileText,
  IconMoon,
  IconRefresh,
  IconSun,
  LanguageSwitcher,
  TOS_VERSION,
  formatLocaleDate,
  type AccentPreset,
  type Locale,
  type ThemeMode,
  type TranslateFn,
  type TranslationKey,
} from '@parry/shared';
import { createDesktopExtraTranslator } from '../desktopI18n';

interface SettingsViewProps {
  theme: ThemeMode;
  accent: AccentPreset;
  locale: Locale;
  analyticsConsent: boolean;
  launchAtStartup: boolean;
  tosAcceptedAt: string | null;
  t: TranslateFn;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeAccent: (accent: AccentPreset) => void;
  onChangeLocale: (locale: Locale) => void;
  onToggleAnalytics: (next: boolean) => void;
  onToggleStartup: (next: boolean) => void;
  onReplayWalkthrough: () => void;
  onCheckUpdates: () => Promise<string>;
  onOpenTerms: () => void;
}

const ACCENT_PRESETS: Array<{ id: AccentPreset; key: TranslationKey; swatch: string }> = [
  { id: 'blue', key: 'accentBlue', swatch: '#3B82F6' },
  { id: 'monochrome', key: 'accentMonochrome', swatch: '#F5F7FA' },
  { id: 'emerald', key: 'accentEmerald', swatch: '#10B981' },
  { id: 'crimson', key: 'accentCrimson', swatch: '#EF4444' },
];

export function SettingsView({
  theme,
  accent,
  locale,
  analyticsConsent,
  launchAtStartup,
  tosAcceptedAt,
  t,
  onChangeTheme,
  onChangeAccent,
  onChangeLocale,
  onToggleAnalytics,
  onToggleStartup,
  onReplayWalkthrough,
  onCheckUpdates,
  onOpenTerms,
}: SettingsViewProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleUpdateCheck = async () => {
    setChecking(true);
    setUpdateMsg(null);
    const msg = await onCheckUpdates();
    setUpdateMsg(msg);
    setChecking(false);
  };

  return (
    <div className="parry-grid-12 parry-enter">
      <section
        className="parry-surface col-span-7"
        style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 20 }}
      >
        <h2 className="display-tight" style={{ margin: 0, fontSize: 19, fontWeight: 600 }}>
          {t('appearanceTitle')}
        </h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          <button
            type="button"
            className={`parry-btn parry-btn-lg ${theme === 'dark' ? 'parry-btn-primary' : ''}`}
            data-track-id="settings-theme-dark"
            onClick={() => onChangeTheme('dark')}
          >
            <IconMoon size={15} />
            <span>{t('themeDark')}</span>
          </button>
          <button
            type="button"
            className={`parry-btn parry-btn-lg ${theme === 'light' ? 'parry-btn-primary' : ''}`}
            data-track-id="settings-theme-light"
            onClick={() => onChangeTheme('light')}
          >
            <IconSun size={15} />
            <span>{t('themeLight')}</span>
          </button>
          <button
            type="button"
            className={`parry-btn parry-btn-lg ${theme === 'system' ? 'parry-btn-primary' : ''}`}
            data-track-id="settings-theme-system"
            onClick={() => onChangeTheme('system')}
          >
            <span>{dx('themeSystem')}</span>
          </button>
        </div>

        <div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginBottom: 10 }}>
            {t('accentPresetLabel')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {ACCENT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`parry-btn ${accent === preset.id ? 'parry-btn-tonal' : ''}`}
                style={{ justifyContent: 'flex-start' }}
                data-track-id={`settings-accent-${preset.id}`}
                onClick={() => onChangeAccent(preset.id)}
              >
                <span
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 9999,
                    backgroundColor: preset.swatch,
                    border: '1px solid var(--hairline-strong)',
                    flexShrink: 0,
                  }}
                />
                {t(preset.key)}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--hairline)',
            paddingTop: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontWeight: 500 }}>{t('languageLabel')}</span>
          <LanguageSwitcher locale={locale} onChange={onChangeLocale} ariaLabel={t('languageLabel')} />
        </div>

        <div
          style={{
            borderTop: '1px solid var(--hairline)',
            paddingTop: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 14 }}>{t('windowsPowerTitle')}</div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ fontSize: 13.5 }}>{t('launchAtStartup')}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{t('globalHotkeyHint')}</div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={launchAtStartup}
              aria-label={t('launchAtStartup')}
              data-checked={launchAtStartup}
              className="parry-switch"
              data-track-id="settings-startup-toggle"
              onClick={() => onToggleStartup(!launchAtStartup)}
            >
              <span className="parry-switch-thumb" />
            </button>
          </div>
        </div>
      </section>

      <aside
        className="parry-surface-low col-span-5"
        style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 18, alignSelf: 'start' }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{t('privacyDiagnostics')}</div>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-2)' }}>
              {t('privacyDiagnosticsDesc')}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={analyticsConsent}
            aria-label={t('privacyDiagnostics')}
            data-checked={analyticsConsent}
            className="parry-switch"
            onClick={() => onToggleAnalytics(!analyticsConsent)}
          >
            <span className="parry-switch-thumb" />
          </button>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--hairline)',
            paddingTop: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 14 }}>{t('updatesSection')}</div>
          <button
            type="button"
            className="parry-btn"
            disabled={checking}
            data-track-id="settings-check-updates"
            onClick={() => void handleUpdateCheck()}
          >
            <IconDownload size={15} />
            {t('checkUpdates')}
          </button>
          {updateMsg && <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{updateMsg}</div>}
        </div>

        <div
          style={{
            borderTop: '1px solid var(--hairline)',
            paddingTop: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 600, fontSize: 14 }}>{t('walkthroughSection')}</div>
          <button
            type="button"
            className="parry-btn"
            data-track-id="settings-replay-walkthrough"
            onClick={onReplayWalkthrough}
          >
            <IconRefresh size={15} />
            {t('replayWalkthrough')}
          </button>
        </div>

        {/* Legal & Terms of Service */}
        <div
          style={{
            borderTop: '1px solid var(--hairline)',
            paddingTop: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>{t('tosModalTitle')}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span className="parry-badge parry-badge-active" style={{ height: 22, fontSize: 11 }}>
                <IconCheck size={12} />
                <span>{t('tosAcceptedBadge')}</span>
              </span>
              <span className="parry-badge parry-badge-accent tabular" style={{ height: 22, fontSize: 11 }}>
                {t('tosVersionLabel')}: {TOS_VERSION}
              </span>
            </div>
          </div>
          {tosAcceptedAt && (
            <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)' }}>
              {formatLocaleDate(locale, tosAcceptedAt)}
            </div>
          )}
          <button
            type="button"
            className="parry-btn"
            data-track-id="settings-read-terms"
            onClick={onOpenTerms}
          >
            <IconFileText size={15} />
            <span>{t('tosReadAgain')}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
