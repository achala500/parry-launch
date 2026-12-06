import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  COOKIE_POLICY_VERSION,
  ConsentBanner,
  CookiePreferencesModal,
  DEFAULT_RUNTIME_CONFIG,
  IconLogIn,
  IconLogOut,
  IconMoon,
  IconSun,
  LanguageSwitcher,
  PAGE_VARIANTS,
  ParryAnalyticsEngine,
  ParryMark,
  SPRING_DEFAULT,
  SPRING_FAST,
  TAP_PRESS,
  applyAppearanceToDom,
  createTranslator,
  detectBrowserLocale,
  doc,
  ensureUserProfile,
  getDoc,
  getFirebaseAuth,
  getFirebaseDb,
  hasCookieDecision,
  isFounderUser,
  loadCookiePreferences,
  onAuthStateChanged,
  resolveEffectiveTheme,
  saveCookiePreferences,
  setDoc,
  signOut,
  type AccentPreset,
  type CookiePreferences,
  type Locale,
  type PlanTier,
  type SystemRuntimeConfig,
  type ThemeMode,
  type User,
} from '@parry/shared';
import { QuickAuthModal } from './components/QuickAuthModal';
import { AdminPage } from './pages/AdminPage';
import { ChangelogPage } from './pages/ChangelogPage';
import { DesktopAuthPage } from './pages/DesktopAuthPage';
import { HomePage } from './pages/HomePage';
import { LegalPage, type LegalSlug } from './pages/LegalPage';
import { PortalPage } from './pages/PortalPage';
import { PricingPage } from './pages/PricingPage';
import { SupportPage } from './pages/SupportPage';

const SHELL_STYLES = `
.parry-header-root {
  position: sticky;
  top: 0;
  z-index: 40;
  border-bottom: 1px solid var(--hairline);
  background-color: var(--s-low);
}
.parry-header-shell {
  max-width: 1200px;
  margin: 0 auto;
}
.parry-header-shell[data-admin='true'] {
  max-width: 1280px;
}
.parry-header-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.parry-user-chip {
  height: 34px;
  padding: 0 10px 0 5px;
  gap: 7px;
  font-size: 12.5px;
  max-width: 150px;
}
.parry-user-chip-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100px;
}
.parry-signout-btn {
  height: 34px;
  padding: 0 10px;
  font-size: 12.5px;
}
@media (max-width: 600px) {
  .parry-user-chip {
    max-width: 112px;
    padding: 0 8px 0 4px;
  }
  .parry-user-chip-label {
    max-width: 68px;
  }
  .parry-signout-label {
    display: none;
  }
  .parry-signout-btn {
    width: 34px;
    padding: 0;
  }
}
`;

export function App() {
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');
  const [theme, setTheme] = useState<ThemeMode>(
    () => (localStorage.getItem('parry_theme') as ThemeMode) || 'dark',
  );
  const [effectiveTheme, setEffectiveTheme] = useState<'dark' | 'light'>(() =>
    resolveEffectiveTheme((localStorage.getItem('parry_theme') as ThemeMode) || 'dark'),
  );
  const [accent, setAccent] = useState<AccentPreset>(
    () => (localStorage.getItem('parry_accent') as AccentPreset) || 'blue',
  );
  const [locale, setLocale] = useState<Locale>(() => detectBrowserLocale());
  const t = useMemo(() => createTranslator(locale), [locale]);

  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileMeta, setProfileMeta] = useState<{
    displayName: string;
    handle: string;
    photoURL: string | null;
  } | null>(null);

  const [plan, setPlan] = useState<PlanTier>('free');
  const [founder, setFounder] = useState(false);
  const [runtimeCfg, setRuntimeCfg] = useState<SystemRuntimeConfig>(DEFAULT_RUNTIME_CONFIG);

  const [cookiePrefs, setCookiePrefs] = useState<CookiePreferences>(
    () =>
      loadCookiePreferences() ?? {
        essential: true,
        preferences: false,
        analytics: false,
        version: COOKIE_POLICY_VERSION,
        updatedAt: '',
      },
  );
  const [hasDecision, setHasDecision] = useState<boolean>(() => hasCookieDecision());
  const [cookieModalOpen, setCookieModalOpen] = useState(false);
  const [consentState, setConsentState] = useState<boolean | null>(null);

  const analyticsRef = useRef<ParryAnalyticsEngine | null>(null);

  const navigate = useCallback(
    (next: string) => {
      if (next === path) return;
      window.history.pushState({}, '', next);
      setPath(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [path],
  );

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Load live site-wide controls from Firestore /system_config/runtime with safe defaults
  useEffect(() => {
    void getDoc(doc(getFirebaseDb(), 'system_config', 'runtime'))
      .then((snap) => {
        if (snap.exists()) {
          setRuntimeCfg({
            ...DEFAULT_RUNTIME_CONFIG,
            ...(snap.data() as Partial<SystemRuntimeConfig>),
          });
        }
      })
      .catch(() => {});
  }, [path]);

  // Apply theme, accent, and language to DOM
  useEffect(() => {
    const resolved = applyAppearanceToDom(theme, accent, locale);
    setEffectiveTheme(resolved);
    try {
      localStorage.setItem('parry_theme', theme);
      localStorage.setItem('parry_accent', accent);
      localStorage.setItem('parry_locale', locale);
    } catch {
      // ignore storage errors
    }

    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = () => setEffectiveTheme(applyAppearanceToDom('system', accent, locale));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme, accent, locale]);

  const persistAppearance = useCallback(
    (next: { theme?: ThemeMode; accent?: AccentPreset; locale?: Locale }) => {
      if (!user) return;
      void setDoc(
        doc(getFirebaseDb(), 'users', user.uid),
        { ...next, updatedAt: new Date().toISOString() },
        { merge: true },
      ).catch(() => {});
    },
    [user],
  );

  const handleThemeChange = useCallback(
    (nextTheme: ThemeMode) => {
      setTheme(nextTheme);
      persistAppearance({ theme: nextTheme });
    },
    [persistAppearance],
  );

  const handleAccentChange = useCallback(
    (nextAccent: AccentPreset) => {
      setAccent(nextAccent);
      persistAppearance({ accent: nextAccent });
    },
    [persistAppearance],
  );

  const handleLocaleChange = useCallback(
    (nextLocale: Locale) => {
      setLocale(nextLocale);
      persistAppearance({ locale: nextLocale });
    },
    [persistAppearance],
  );

  // Analytics engine
  useEffect(() => {
    const engine = new ParryAnalyticsEngine({
      app: 'web',
      getUid: () => user?.uid ?? null,
      getRoute: () => path,
      getTheme: () => theme,
      getAccent: () => accent,
      getLocale: () => locale,
    });
    analyticsRef.current = engine;
    setConsentState(engine.getConsent());
    if (engine.getConsent() === true) {
      engine.start();
      engine.trackFunnel('visit', path);
    }
    return () => engine.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    analyticsRef.current?.notifyRouteChange(path);
    if (path === '/pricing') {
      analyticsRef.current?.trackFunnel('pricing', 'view');
    }
  }, [path]);

  // Auth listener + automatic ensureUserProfile
  useEffect(() => {
    const auth = getFirebaseAuth();
    const db = getFirebaseDb();
    return onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthLoading(false);

      if (nextUser) {
        await ensureUserProfile(db, nextUser);
        const [isF, snap] = await Promise.all([
          isFounderUser(nextUser.uid),
          getDoc(doc(db, 'users', nextUser.uid)).catch(() => null),
        ]);
        setFounder(isF);

        if (snap?.exists()) {
          const data = snap.data();
          if (data.plan) setPlan(data.plan as PlanTier);
          if (data.theme) setTheme(data.theme as ThemeMode);
          if (data.accent) setAccent(data.accent as AccentPreset);
          if (data.locale) setLocale(data.locale as Locale);
          setProfileMeta({
            displayName:
              typeof data.displayName === 'string' && data.displayName
                ? data.displayName
                : nextUser.displayName || nextUser.email?.split('@')[0] || '',
            handle: typeof data.handle === 'string' ? data.handle : '',
            photoURL:
              typeof data.photoURL === 'string' ? data.photoURL : nextUser.photoURL ?? null,
          });
        } else {
          setProfileMeta({
            displayName: nextUser.displayName || nextUser.email?.split('@')[0] || '',
            handle: '',
            photoURL: nextUser.photoURL ?? null,
          });
        }
      } else {
        setFounder(false);
        setPlan('free');
        setProfileMeta(null);
      }
    });
  }, []);

  const navItems = useMemo(
    () => [
      { to: '/', label: t('navHome') },
      { to: '/pricing', label: t('navPricing') },
      { to: '/changelog', label: t('navChangelog') },
      { to: '/support', label: t('navSupport') },
      { to: '/app', label: t('navPortal') },
      ...(founder ? [{ to: '/admin', label: t('navAdmin') }] : []),
    ],
    [t, founder],
  );

  const navRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pill, setPill] = useState<{ left: number; width: number; visible: boolean }>({
    left: 4,
    width: 0,
    visible: false,
  });

  const syncPill = useCallback(() => {
    const activeEl = navRefs.current[path];
    if (activeEl) {
      setPill({ left: activeEl.offsetLeft, width: activeEl.offsetWidth, visible: true });
    } else {
      setPill((prev) => ({ ...prev, visible: false }));
    }
  }, [path]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(syncPill);
    window.addEventListener('resize', syncPill);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', syncPill);
    };
  }, [syncPill, locale, founder]);

  const legalMatch = path.match(/^\/legal\/(privacy|terms|refunds|licenses|safety|security|dpa)$/);
  const isKnownSubpage =
    path === '/pricing' ||
    path === '/changelog' ||
    path === '/auth/desktop' ||
    path === '/app' ||
    path === '/support' ||
    path === '/admin' ||
    Boolean(legalMatch);
  const isHome = !isKnownSubpage;

  const chipLabel =
    (profileMeta?.handle ? `@${profileMeta.handle}` : profileMeta?.displayName) ||
    user?.displayName ||
    user?.email?.split('@')[0] ||
    t('navPortal');
  const chipPhoto = profileMeta?.photoURL ?? user?.photoURL ?? null;
  const chipInitial = (chipLabel.replace(/^@/, '') || 'P').slice(0, 1).toUpperCase();

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: 'var(--canvas)',
      }}
    >
      <style>{SHELL_STYLES}</style>

      {/* Optional Live Announcement / Maintenance Banner */}
      {(runtimeCfg.maintenanceMode ||
        (runtimeCfg.announcementEnabled && runtimeCfg.announcementText)) && (
        <div
          role="status"
          style={{
            padding: '8px 18px',
            textAlign: 'center',
            fontSize: 12.5,
            fontWeight: 500,
            backgroundColor: runtimeCfg.maintenanceMode
              ? 'var(--status-warn-tonal)'
              : 'var(--accent-tonal)',
            color: runtimeCfg.maintenanceMode ? 'var(--status-warn)' : 'var(--accent-text)',
            borderBottom: '1px solid var(--hairline)',
          }}
        >
          {runtimeCfg.maintenanceMode
            ? runtimeCfg.maintenanceNote || t('upToDate')
            : runtimeCfg.announcementText}
        </div>
      )}

      {/* Responsive Header */}
      <header className="parry-header-root">
        <div
          className="parry-header-inner parry-header-shell"
          data-admin={path === '/admin'}
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 9,
              background: 'none',
              border: 'none',
              color: 'var(--ink)',
              cursor: 'pointer',
              padding: 0,
              flexShrink: 0,
            }}
          >
            <ParryMark size={22} />
            <span style={{ fontWeight: 700, letterSpacing: '0.1em', fontSize: 15 }}>
              {t('brand')}
            </span>
          </button>

          <div className="parry-nav-wrap">
            <nav className="parry-tabs" aria-label={t('navHome')}>
              {pill.visible && (
                <div
                  className="parry-tab-pill"
                  style={{ width: pill.width, transform: `translateX(${pill.left}px)` }}
                />
              )}
              {navItems.map((item) => (
                <button
                  key={item.to}
                  ref={(el) => {
                    navRefs.current[item.to] = el;
                  }}
                  type="button"
                  className="parry-tab-btn"
                  data-active={path === item.to}
                  data-track-id={`web-nav-${item.to.replace('/', '') || 'home'}`}
                  onClick={() => navigate(item.to)}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="parry-header-actions">
            <LanguageSwitcher
              locale={locale}
              onChange={handleLocaleChange}
              compact
              ariaLabel={t('languageLabel')}
            />

            <motion.button
              whileTap={TAP_PRESS}
              transition={SPRING_FAST}
              type="button"
              className="parry-btn"
              style={{ width: 34, height: 34, padding: 0, flexShrink: 0, overflow: 'hidden' }}
              aria-label={effectiveTheme === 'dark' ? t('themeLight') : t('themeDark')}
              onClick={() =>
                handleThemeChange(effectiveTheme === 'dark' ? 'light' : 'dark')
              }
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={effectiveTheme}
                  initial={{ rotate: -45, scale: 0.65, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: 45, scale: 0.65, opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  style={{ display: 'inline-flex' }}
                >
                  {effectiveTheme === 'light' ? <IconMoon size={15} /> : <IconSun size={15} />}
                </motion.span>
              </AnimatePresence>
            </motion.button>

            {authLoading ? (
              <div
                aria-hidden="true"
                data-testid="header-auth-skeleton"
                style={{
                  width: 82,
                  height: 34,
                  borderRadius: 9999,
                  backgroundColor: 'var(--s-high)',
                  border: '1px solid var(--hairline)',
                  flexShrink: 0,
                }}
              />
            ) : !user ? (
              <button
                type="button"
                className="parry-btn parry-btn-primary"
                data-track-id="header-signin-cta"
                onClick={() => setAuthModalOpen(true)}
                style={{
                  height: 34,
                  padding: '0 12px',
                  fontSize: 12.5,
                  flexShrink: 0,
                }}
              >
                <IconLogIn size={14} />
                <span>{t('signIn')}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="parry-btn parry-user-chip"
                  data-track-id="header-account-chip"
                  onClick={() => navigate('/app')}
                  title={`${t('signedInAs')} ${user.email || chipLabel}`}
                >
                  {chipPhoto ? (
                    <img
                      src={chipPhoto}
                      alt=""
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 9999,
                        objectFit: 'cover',
                        flexShrink: 0,
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 9999,
                        backgroundColor: 'var(--accent-tonal)',
                        color: 'var(--accent-text)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 11,
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {chipInitial}
                    </span>
                  )}
                  <span className="parry-user-chip-label">{chipLabel}</span>
                </button>

                <button
                  type="button"
                  className="parry-btn parry-signout-btn"
                  aria-label={t('signOut')}
                  title={t('signOut')}
                  data-track-id="header-signout-cta"
                  onClick={() => void signOut(getFirebaseAuth())}
                >
                  <IconLogOut size={14} />
                  <span className="parry-signout-label">{t('signOut')}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main
        style={
          isHome
            ? { flex: 1, width: '100%', maxWidth: '100%', margin: 0, padding: 0 }
            : {
                flex: 1,
                maxWidth: path === '/admin' ? 1280 : 1140,
                width: '100%',
                margin: '0 auto',
                padding: 'clamp(20px, 3.5vw, 32px) clamp(14px, 3.5vw, 24px) 64px',
              }
        }
      >
        <MotionConfig reducedMotion="user">
          <AnimatePresence mode="wait">
            {isHome && (
              <motion.div
                key="home"
                variants={PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={SPRING_DEFAULT}
              >
                <HomePage
                  t={t}
                  effectiveTheme={effectiveTheme}
                  downloadsEnabled={runtimeCfg.downloadsEnabled}
                  onNavigate={navigate}
                  onDownloadTrack={(file) => analyticsRef.current?.trackFunnel('download', file)}
                />
              </motion.div>
            )}
            {path === '/pricing' && (
              <motion.div
                key="pricing"
                variants={PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={SPRING_DEFAULT}
              >
                <PricingPage
                  locale={locale}
                  t={t}
                  regionalPricingEnabled={runtimeCfg.regionalPricingEnabled}
                  onSelectPlan={(tier) => {
                    analyticsRef.current?.trackFeature('pricing_select', tier === 'free' ? 0 : 1);
                    navigate('/app');
                  }}
                />
              </motion.div>
            )}
            {path === '/changelog' && (
              <motion.div
                key="changelog"
                variants={PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={SPRING_DEFAULT}
              >
                <ChangelogPage t={t} locale={locale} />
              </motion.div>
            )}
            {path === '/auth/desktop' && (
              <motion.div
                key="desktop-auth"
                variants={PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={SPRING_DEFAULT}
              >
                <DesktopAuthPage t={t} locale={locale} />
              </motion.div>
            )}
            {path === '/app' && (
              <motion.div
                key="portal"
                variants={PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={SPRING_DEFAULT}
              >
                <PortalPage
                  user={user}
                  plan={plan}
                  theme={theme}
                  accent={accent}
                  locale={locale}
                  analyticsConsent={consentState === true}
                  allowSignups={runtimeCfg.allowSignups}
                  telemetrySummary={analyticsRef.current?.getSummary() ?? null}
                  t={t}
                  onChangeTheme={handleThemeChange}
                  onChangeAccent={handleAccentChange}
                  onChangeLocale={handleLocaleChange}
                  onToggleAnalytics={(allowed) => {
                    const saved = saveCookiePreferences({
                      preferences: cookiePrefs.preferences,
                      analytics: allowed,
                    });
                    setCookiePrefs(saved);
                    setHasDecision(true);
                    setConsentState(saved.analytics);
                  }}
                  onNavigate={navigate}
                />
              </motion.div>
            )}
            {path === '/support' && (
              <motion.div
                key="support"
                variants={PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={SPRING_DEFAULT}
              >
                <SupportPage
                  user={user}
                  t={t}
                  locale={locale}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              </motion.div>
            )}
            {legalMatch && (
              <motion.div
                key={`legal-${legalMatch[1]}`}
                variants={PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={SPRING_DEFAULT}
              >
                <LegalPage
                  slug={(legalMatch[1] === 'security' ? 'safety' : legalMatch[1]) as LegalSlug}
                  onNavigate={navigate}
                  t={t}
                  locale={locale}
                />
              </motion.div>
            )}
            {path === '/admin' && (
              <motion.div
                key="admin"
                variants={PAGE_VARIANTS}
                initial="initial"
                animate="animate"
                exit="exit"
                transition={SPRING_DEFAULT}
              >
                <AdminPage user={user} isFounder={founder} t={t} />
              </motion.div>
            )}
          </AnimatePresence>
        </MotionConfig>
      </main>

      <footer
        style={{
          borderTop: '1px solid var(--hairline)',
          backgroundColor: 'var(--s-low)',
          padding: '22px clamp(14px, 3.5vw, 24px)',
        }}
      >
        <div
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: 12.5,
            color: 'var(--ink-2)',
          }}
        >
          <span>{t('footerTagline')}</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => navigate('/changelog')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--ink-2)',
                cursor: 'pointer',
                fontSize: 12.5,
                padding: 0,
              }}
            >
              {t('navChangelog')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/support')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--ink-2)',
                cursor: 'pointer',
                fontSize: 12.5,
                padding: 0,
              }}
            >
              {t('navSupport')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/legal/privacy')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--ink-2)',
                cursor: 'pointer',
                fontSize: 12.5,
                padding: 0,
              }}
            >
              {t('footerPrivacy')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/legal/terms')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--ink-2)',
                cursor: 'pointer',
                fontSize: 12.5,
                padding: 0,
              }}
            >
              {t('footerTerms')}
            </button>
            <button
              type="button"
              onClick={() => navigate('/legal/safety')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--ink-2)',
                cursor: 'pointer',
                fontSize: 12.5,
                padding: 0,
              }}
            >
              {t('footerSecurity')}
            </button>
            <button
              type="button"
              data-track-id="footer-cookie-preferences"
              onClick={() => setCookieModalOpen(true)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--ink-2)',
                cursor: 'pointer',
                fontSize: 12.5,
                padding: 0,
              }}
            >
              {t('footerCookies')}
            </button>
          </div>
        </div>
      </footer>

      <ConsentBanner
        visible={!hasDecision}
        t={t}
        onAllow={() => {
          const saved = saveCookiePreferences({ preferences: true, analytics: true });
          setCookiePrefs(saved);
          setHasDecision(true);
          setConsentState(true);
          analyticsRef.current?.trackFunnel('visit', path);
        }}
        onEssential={() => {
          const saved = saveCookiePreferences({ preferences: false, analytics: false });
          setCookiePrefs(saved);
          setHasDecision(true);
          setConsentState(false);
        }}
        onCustomize={() => setCookieModalOpen(true)}
      />

      <CookiePreferencesModal
        open={cookieModalOpen}
        preferences={cookiePrefs}
        t={t}
        onSave={(next) => {
          const saved = saveCookiePreferences(next);
          setCookiePrefs(saved);
          setHasDecision(true);
          setConsentState(saved.analytics);
          if (saved.analytics) {
            analyticsRef.current?.trackFunnel('visit', path);
          }
        }}
        onClose={() => setCookieModalOpen(false)}
      />

      <QuickAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        t={t}
        allowSignups={runtimeCfg.allowSignups}
      />
    </div>
  );
}
