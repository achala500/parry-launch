import { useEffect, useMemo, useState } from 'react';
import { Bell, Cpu, Download, FileText, Moon, Shield, Sun, User } from 'lucide-react';
import {
  LanguageSwitcher,
  TOS_VERSION,
  formatLocaleDate,
  formatLocaleNumber,
  type AccentPreset,
  type Locale,
  type SessionDifficulty,
  type ThemeMode,
  type TranslateFn,
  type TranslationKey,
} from '@parry/shared';
import { getEngineDiagnostics, testShieldInterception, type EngineDiagnostics } from '../bridge';
import { createDesktopExtraTranslator } from '../desktopI18n';
import { createV3Translator } from '../v3Labels';

interface SettingsViewProps {
  theme: ThemeMode;
  accent: AccentPreset;
  locale: Locale;
  defaultDifficulty: SessionDifficulty;
  analyticsConsent: boolean;
  launchAtStartup: boolean;
  soundEnabled: boolean;
  tosAcceptedAt: string | null;
  diagnosticsFallback?: {
    shieldEnforcing?: boolean;
    blockedAppsCount?: number;
    blockedKeywordsCount?: number;
    alwaysAllowedCount?: number;
    schedulesEnabledCount?: number;
  };
  t: TranslateFn;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeAccent: (accent: AccentPreset) => void;
  onChangeLocale: (locale: Locale) => void;
  onChangeDefaultDifficulty: (difficulty: SessionDifficulty) => void;
  onToggleAnalytics: (next: boolean) => void;
  onToggleStartup: (next: boolean) => void;
  onToggleSound: (next: boolean) => void;
  onCheckUpdates: () => Promise<string>;
  onOpenAccount: () => void;
  onOpenTerms: () => void;
  onPreviewShield?: () => void;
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
  defaultDifficulty,
  analyticsConsent,
  launchAtStartup,
  soundEnabled,
  tosAcceptedAt,
  diagnosticsFallback,
  t,
  onChangeTheme,
  onChangeAccent,
  onChangeLocale,
  onChangeDefaultDifficulty,
  onToggleAnalytics,
  onToggleStartup,
  onToggleSound,
  onCheckUpdates,
  onOpenAccount,
  onOpenTerms,
  onPreviewShield,
}: SettingsViewProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const v3 = useMemo(() => createV3Translator(locale), [locale]);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [diag, setDiag] = useState<EngineDiagnostics | null>(null);
  const [shieldNotice, setShieldNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadDiag = async () => {
      const res = await getEngineDiagnostics(diagnosticsFallback);
      if (active) setDiag(res);
    };
    void loadDiag();
    return () => {
      active = false;
    };
  }, [diagnosticsFallback]);

  const handleUpdateCheck = async () => {
    setChecking(true);
    setUpdateMsg(null);
    const msg = await onCheckUpdates();
    setUpdateMsg(msg);
    setChecking(false);
  };

  const handleTestShield = async () => {
    setShieldNotice(null);
    await testShieldInterception('Shield Diagnostic Preview');
    onPreviewShield?.();
    const updated = await getEngineDiagnostics(diagnosticsFallback);
    setDiag(updated);
    setShieldNotice(v3('testShieldSent'));
  };

  const trackedMins = Math.max(0, Math.round((diag?.todayScreenTimeSec ?? 0) / 60));

  return (
    <div className="parry-grid-12 parry-enter">
      <section
        className="parry-surface col-span-7"
        style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 20 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <h2 className="display-tight" style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
            {t('appearanceTitle')}
          </h2>
          <button
            type="button"
            className="parry-btn parry-btn-tonal"
            style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
            onClick={onOpenAccount}
          >
            <User size={14} />
            <span>{v3('accountSectionLabel')}</span>
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          <button
            type="button"
            className={`parry-btn parry-btn-lg ${theme === 'dark' ? 'parry-btn-primary' : ''}`}
            onClick={() => onChangeTheme('dark')}
          >
            <Moon size={15} />
            <span>{t('themeDark')}</span>
          </button>
          <button
            type="button"
            className={`parry-btn parry-btn-lg ${theme === 'light' ? 'parry-btn-primary' : ''}`}
            onClick={() => onChangeTheme('light')}
          >
            <Sun size={15} />
            <span>{t('themeLight')}</span>
          </button>
          <button
            type="button"
            className={`parry-btn parry-btn-lg ${theme === 'system' ? 'parry-btn-primary' : ''}`}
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
                <span>{t(preset.key)}</span>
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--hairline)',
            paddingTop: 16,
            display: 'grid',
            gridTemplateColumns: '1fr auto',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div>
            <div style={{ fontWeight: 500 }}>{t('difficultyLabel')}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{t('difficultyTimeoutDesc')}</div>
          </div>
          <select
            className="parry-select"
            style={{ width: 170 }}
            value={defaultDifficulty}
            onChange={(e) => onChangeDefaultDifficulty(e.target.value as SessionDifficulty)}
          >
            <option value="standard">{t('difficultyStandard')}</option>
            <option value="timeout">{t('difficultyTimeout')}</option>
            <option value="deep_focus">{t('difficultyDeepFocus')}</option>
          </select>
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
            gap: 14,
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
              onClick={() => onToggleStartup(!launchAtStartup)}
            >
              <span className="parry-switch-thumb" />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Bell size={15} style={{ color: 'var(--ink-2)' }} />
              <div>
                <div style={{ fontSize: 13.5 }}>{v3('soundAlertsLabel')}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{v3('soundAlertsSub')}</div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              aria-label={v3('soundAlertsLabel')}
              data-checked={soundEnabled}
              className="parry-switch"
              onClick={() => onToggleSound(!soundEnabled)}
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
        {/* Non-Destructive Shielding & Emergency Safety Disclaimer */}
        <div
          className="parry-surface"
          style={{
            padding: 16,
            borderRadius: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 13.5 }}>
            <Shield size={15} style={{ color: 'var(--status-active)' }} />
            <span>{v3('alwaysAllowedTitle')}</span>
          </div>
          <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>
            {v3('emergencyDisclaimer')}
          </p>
        </div>

        {/* Engine Diagnostics & 1-Click Live Shield Verification */}
        <div
          className="parry-surface"
          style={{
            padding: 16,
            borderRadius: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontWeight: 600, fontSize: 13.5 }}>
              <Cpu size={14} style={{ color: 'var(--accent)' }} />
              <span>{v3('engineDiagnosticsTitle')}</span>
            </div>
            <span className={`parry-badge ${diag?.shieldEnforcing ? 'parry-badge-active' : ''}`} style={{ height: 22, fontSize: 11 }}>
              {diag?.shieldEnforcing ? v3('engineShieldEnforcing') : v3('engineShieldStandby')}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, fontSize: 12 }}>
            <div style={{ color: 'var(--ink-2)' }}>{v3('engineBlockedRules')}</div>
            <div className="tabular" style={{ textAlign: 'right', fontWeight: 600 }}>
              {formatLocaleNumber(locale, (diag?.blockedAppsCount ?? 0) + (diag?.blockedKeywordsCount ?? 0), 0)}
            </div>
            <div style={{ color: 'var(--ink-2)' }}>{v3('engineTrackedToday')}</div>
            <div className="tabular" style={{ textAlign: 'right', fontWeight: 600 }}>
              {formatLocaleNumber(locale, trackedMins, 0)}{dx('minUnit')}
            </div>
          </div>

          <div style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
            {diag?.nativeReady ? v3('engineStatusReady') : v3('engineStatusBrowserPreview')} · v{diag?.appVersion || '0.3.0'}
          </div>

          <button
            type="button"
            className="parry-btn parry-btn-tonal"
            style={{ height: 34, fontSize: 12.5 }}
            onClick={() => void handleTestShield()}
          >
            <Shield size={14} />
            <span>{v3('testShieldBtn')}</span>
          </button>
          {shieldNotice && (
            <div style={{ fontSize: 12, color: 'var(--status-active)' }}>{shieldNotice}</div>
          )}
        </div>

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
            onClick={() => void handleUpdateCheck()}
          >
            <Download size={15} />
            <span>{t('checkUpdates')}</span>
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
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>{t('tosModalTitle')}</span>
            <span className="parry-badge parry-badge-accent tabular" style={{ height: 22, fontSize: 11 }}>
              {t('tosVersionLabel')}: {TOS_VERSION}
            </span>
          </div>
          {tosAcceptedAt && (
            <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)' }}>
              {formatLocaleDate(locale, tosAcceptedAt)}
            </div>
          )}
          <button type="button" className="parry-btn" onClick={onOpenTerms}>
            <FileText size={15} />
            <span>{t('tosReadAgain')}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
