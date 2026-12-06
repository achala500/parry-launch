import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Cpu, Download, FileText, Moon, Shield, Sun, User } from 'lucide-react';
import {
  LanguageSwitcher,
  SPRING_DEFAULT,
  SPRING_FAST,
  TAP_PRESS,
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
    <motion.div
      className="parry-grid-12"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_DEFAULT}
    >
      <section
        className="parry-surface col-span-7"
        style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 20 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <h2 className="display-tight" style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>
            {t('appearanceTitle')}
          </h2>
          <motion.button
            whileHover={{ y: -1, scale: 1.015 }}
            whileTap={TAP_PRESS}
            transition={SPRING_FAST}
            type="button"
            className="parry-btn parry-btn-tonal"
            style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
            onClick={onOpenAccount}
          >
            <User size={14} />
            <span>{v3('accountSectionLabel')}</span>
          </motion.button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          {(
            [
              { id: 'dark' as const, label: t('themeDark'), icon: <Moon size={15} /> },
              { id: 'light' as const, label: t('themeLight'), icon: <Sun size={15} /> },
              { id: 'system' as const, label: dx('themeSystem'), icon: null },
            ]
          ).map((item) => {
            const active = theme === item.id;
            return (
              <motion.button
                key={item.id}
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                type="button"
                className="parry-btn parry-btn-lg"
                style={{
                  position: 'relative',
                  fontSize: 12.5,
                  color: active ? '#fff' : 'var(--ink)',
                  borderColor: active ? 'transparent' : 'var(--hairline-strong)',
                  backgroundColor: active ? 'transparent' : 'var(--s-low)',
                }}
                onClick={() => onChangeTheme(item.id)}
              >
                {active && (
                  <motion.span
                    layoutId="settings-theme-pill"
                    transition={SPRING_FAST}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      borderRadius: 'inherit',
                      backgroundColor: 'var(--accent)',
                    }}
                  />
                )}
                <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  {item.icon}
                  <span>{item.label}</span>
                </span>
              </motion.button>
            );
          })}
        </div>

        <div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginBottom: 10 }}>
            {t('accentPresetLabel')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
            {ACCENT_PRESETS.map((preset) => {
              const selected = accent === preset.id;
              return (
                <motion.button
                  key={preset.id}
                  whileHover={{ y: -1, scale: 1.01 }}
                  whileTap={TAP_PRESS}
                  transition={SPRING_FAST}
                  type="button"
                  className="parry-btn"
                  style={{
                    position: 'relative',
                    justifyContent: 'flex-start',
                    color: selected ? 'var(--accent-text)' : 'var(--ink)',
                    borderColor: selected ? 'transparent' : 'var(--hairline-strong)',
                    backgroundColor: 'transparent',
                  }}
                  onClick={() => onChangeAccent(preset.id)}
                >
                  {selected && (
                    <motion.span
                      layoutId="settings-accent-pill"
                      transition={SPRING_FAST}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 'inherit',
                        backgroundColor: 'var(--accent-tonal)',
                        border: '1px solid var(--accent-border)',
                      }}
                    />
                  )}
                  <motion.span
                    animate={{ scale: selected ? 1.18 : 1 }}
                    transition={SPRING_FAST}
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      width: 14,
                      height: 14,
                      borderRadius: 9999,
                      backgroundColor: preset.swatch,
                      border: '1px solid var(--hairline-strong)',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ position: 'relative', zIndex: 1 }}>{t(preset.key)}</span>
                </motion.button>
              );
            })}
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
            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              role="switch"
              aria-checked={launchAtStartup}
              aria-label={t('launchAtStartup')}
              data-checked={launchAtStartup}
              className="parry-switch"
              onClick={() => onToggleStartup(!launchAtStartup)}
            >
              <span className="parry-switch-thumb" />
            </motion.button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Bell size={15} style={{ color: 'var(--ink-2)' }} />
              <div>
                <div style={{ fontSize: 13.5 }}>{v3('soundAlertsLabel')}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{v3('soundAlertsSub')}</div>
              </div>
            </div>
            <motion.button
              whileTap={{ scale: 0.94 }}
              type="button"
              role="switch"
              aria-checked={soundEnabled}
              aria-label={v3('soundAlertsLabel')}
              data-checked={soundEnabled}
              className="parry-switch"
              onClick={() => onToggleSound(!soundEnabled)}
            >
              <span className="parry-switch-thumb" />
            </motion.button>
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
              <motion.span
                animate={{
                  scale: diag?.shieldEnforcing ? [1, 1.4, 1] : 1,
                  opacity: diag?.shieldEnforcing ? [0.8, 1, 0.8] : 0.7,
                }}
                transition={{
                  repeat: diag?.shieldEnforcing ? Infinity : 0,
                  duration: 1.8,
                  ease: 'easeInOut',
                }}
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: 9999,
                  backgroundColor: diag?.shieldEnforcing ? 'var(--status-active)' : 'var(--ink-2)',
                }}
              />
              <span>{diag?.shieldEnforcing ? v3('engineShieldEnforcing') : v3('engineShieldStandby')}</span>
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
            {diag?.nativeReady ? v3('engineStatusReady') : v3('engineStatusBrowserPreview')} · v{diag?.appVersion || '0.4.0'}
          </div>

          <motion.button
            whileHover={{ y: -1, scale: 1.012 }}
            whileTap={TAP_PRESS}
            transition={SPRING_FAST}
            type="button"
            className="parry-btn parry-btn-tonal"
            style={{ height: 34, fontSize: 12.5 }}
            onClick={() => void handleTestShield()}
          >
            <Shield size={14} />
            <span>{v3('testShieldBtn')}</span>
          </motion.button>
          <AnimatePresence>
            {shieldNotice && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={SPRING_FAST}
                style={{ fontSize: 12, color: 'var(--status-active)' }}
              >
                {shieldNotice}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>{t('privacyDiagnostics')}</div>
            <p style={{ margin: '4px 0 0', fontSize: 12.5, color: 'var(--ink-2)' }}>
              {t('privacyDiagnosticsDesc')}
            </p>
          </div>
          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            role="switch"
            aria-checked={analyticsConsent}
            aria-label={t('privacyDiagnostics')}
            data-checked={analyticsConsent}
            className="parry-switch"
            onClick={() => onToggleAnalytics(!analyticsConsent)}
          >
            <span className="parry-switch-thumb" />
          </motion.button>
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
          <motion.button
            whileTap={TAP_PRESS}
            transition={SPRING_FAST}
            type="button"
            className="parry-btn"
            disabled={checking}
            onClick={() => void handleUpdateCheck()}
          >
            <motion.span
              animate={checking ? { rotate: 360 } : { rotate: 0 }}
              transition={
                checking
                  ? { repeat: Infinity, duration: 1, ease: 'linear' }
                  : SPRING_FAST
              }
              style={{ display: 'inline-flex' }}
            >
              <Download size={15} />
            </motion.span>
            <span>{t('checkUpdates')}</span>
          </motion.button>
          <AnimatePresence>
            {updateMsg && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={SPRING_FAST}
                style={{ fontSize: 12.5, color: 'var(--ink-2)' }}
              >
                {updateMsg}
              </motion.div>
            )}
          </AnimatePresence>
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
          <motion.button
            whileTap={TAP_PRESS}
            transition={SPRING_FAST}
            type="button"
            className="parry-btn"
            onClick={onOpenTerms}
          >
            <FileText size={15} />
            <span>{t('tosReadAgain')}</span>
          </motion.button>
        </div>
      </aside>
    </motion.div>
  );
}
