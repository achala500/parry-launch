import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ConsentBanner,
  IconMoon,
  IconSun,
  LanguageSwitcher,
  ParryAnalyticsEngine,
  ParryMark,
  createTranslator,
  detectBrowserLocale,
  doc,
  getDoc,
  getFirebaseAuth,
  getFirebaseDb,
  isFounderUser,
  onAuthStateChanged,
  setDoc,
  type AccentPreset,
  type Locale,
  type PlanTier,
  type ThemeMode,
  type User,
} from '@parry/shared';
import { HomePage } from './pages/HomePage';
import { PricingPage } from './pages/PricingPage';
import { ChangelogPage } from './pages/ChangelogPage';
import { PortalPage } from './pages/PortalPage';
import { SupportPage } from './pages/SupportPage';
import { LegalPage, type LegalSlug } from './pages/LegalPage';
import { AdminPage } from './pages/AdminPage';

export function App() {
  const [path, setPath] = useState<string>(() => window.location.pathname || '/');
  const [theme, setTheme] = useState<ThemeMode>(
    () => (localStorage.getItem('parry_theme') as ThemeMode) || 'dark',
  );
  const [accent, setAccent] = useState<AccentPreset>(
    () => (localStorage.getItem('parry_accent') as AccentPreset) || 'blue',
  );
  const [locale, setLocale] = useState<Locale>(() => detectBrowserLocale());
  const t = useMemo(() => createTranslator(locale), [locale]);

  const [user, setUser] = useState<User | null>(null);
  const [plan, setPlan] = useState<PlanTier>('free');
  const [founder, setFounder] = useState(false);
  const [consentState, setConsentState] = useState<boolean | null>(null);
  const analyticsRef = useRef<ParryAnalyticsEngine | null>(null);

  const navigate = (next: string) => {
    if (next === path) return;
    window.history.pushState({}, '', next);
    setPath(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-accent', accent);
    document.documentElement.setAttribute('lang', locale);
    localStorage.setItem('parry_theme', theme);
    localStorage.setItem('parry_accent', accent);
    localStorage.setItem('parry_locale', locale);
    if (user) {
      void setDoc(
        doc(getFirebaseDb(), 'users', user.uid),
        { theme, accent, locale, updatedAt: new Date().toISOString() },
        { merge: true },
      ).catch(() => {});
    }
  }, [theme, accent, locale, user]);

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

  useEffect(() => {
    return onAuthStateChanged(getFirebaseAuth(), async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const [isF, snap] = await Promise.all([
          isFounderUser(nextUser.uid),
          getDoc(doc(getFirebaseDb(), 'users', nextUser.uid)).catch(() => null),
        ]);
        setFounder(isF);
        if (snap?.exists()) {
          const data = snap.data();
          if (data.plan) setPlan(data.plan as PlanTier);
          if (data.theme) setTheme(data.theme as ThemeMode);
          if (data.accent) setAccent(data.accent as AccentPreset);
          if (data.locale) setLocale(data.locale as Locale);
        }
      } else {
        setFounder(false);
        setPlan('free');
      }
    });
  }, []);

  const legalMatch = path.match(/^\/legal\/(privacy|terms|refunds|licenses|safety|dpa)$/);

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

  const activeNav = legalMatch
    ? null
    : navItems.some((item) => item.to === path)
      ? path
      : '/';

  const navRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{ left: number; width: number; visible: boolean }>({
    left: 4,
    width: 0,
    visible: false,
  });

  useEffect(() => {
    const updatePill = () => {
      if (!activeNav) {
        setPillStyle((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const el = navRefs.current[activeNav];
      if (el) {
        setPillStyle({ left: el.offsetLeft, width: el.offsetWidth, visible: true });
      }
    };
    updatePill();
    window.addEventListener('resize', updatePill);
    return () => window.removeEventListener('resize', updatePill);
  }, [activeNav, locale, founder]);

  const footerLegalLinks: Array<{ slug: LegalSlug; label: string }> = [
    { slug: 'privacy', label: 'Privacy' },
    { slug: 'terms', label: 'Terms' },
    { slug: 'refunds', label: 'Refunds' },
    { slug: 'safety', label: 'Safety' },
    { slug: 'dpa', label: 'DPA' },
    { slug: 'licenses', label: 'Licenses' },
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--canvas)' }}>
      {/* Flagship Header */}
      <header
        style={{
          height: 68,
          borderBottom: '1px solid var(--hairline)',
          backgroundColor: 'var(--s-low)',
          position: 'sticky',
          top: 0,
          zIndex: 40,
        }}
      >
        <div
          style={{
            maxWidth: 1140,
            height: '100%',
            margin: '0 auto',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              background: 'none',
              border: 'none',
              color: 'var(--ink)',
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <span style={{ color: 'var(--accent)', display: 'flex' }}>
              <ParryMark size={24} />
            </span>
            <span style={{ fontWeight: 700, letterSpacing: '0.1em', fontSize: 15 }}>
              {t('brand')}
            </span>
          </button>

          <nav className="parry-tabs" aria-label="Primary navigation">
            <div
              className="parry-tab-pill"
              style={{
                width: pillStyle.width,
                transform: `translateX(${pillStyle.left}px)`,
                opacity: pillStyle.visible ? 1 : 0,
              }}
            />
            {navItems.map((item) => (
              <button
                key={item.to}
                ref={(el) => {
                  navRefs.current[item.to] = el;
                }}
                type="button"
                className="parry-tab-btn"
                data-active={activeNav === item.to}
                onClick={() => navigate(item.to)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LanguageSwitcher locale={locale} onChange={setLocale} compact />
            <button
              type="button"
              className="parry-btn"
              style={{ width: 34, height: 34, padding: 0 }}
              aria-label="Toggle theme"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main style={{ flex: 1, maxWidth: 1140, width: '100%', margin: '0 auto', padding: '36px 24px 64px' }}>
        {path === '/' && (
          <HomePage
            t={t}
            onNavigate={navigate}
            onDownloadTrack={(file) => analyticsRef.current?.trackFunnel('download', file)}
          />
        )}
        {path === '/pricing' && (
          <PricingPage
            locale={locale}
            t={t}
            onSelectPlan={(tier) => {
              analyticsRef.current?.trackFeature('pricing_select', tier === 'free' ? 0 : 1);
              navigate('/app');
            }}
          />
        )}
        {path === '/changelog' && <ChangelogPage />}
        {path === '/app' && (
          <PortalPage
            user={user}
            plan={plan}
            theme={theme}
            accent={accent}
            locale={locale}
            analyticsConsent={consentState === true}
            telemetrySummary={analyticsRef.current?.getSummary() ?? null}
            t={t}
            onChangeTheme={setTheme}
            onChangeAccent={setAccent}
            onChangeLocale={setLocale}
            onToggleAnalytics={(allowed) => {
              analyticsRef.current?.setConsent(allowed);
              setConsentState(allowed);
            }}
          />
        )}
        {path === '/support' && <SupportPage user={user} t={t} />}
        {legalMatch && <LegalPage slug={legalMatch[1] as LegalSlug} onNavigate={navigate} />}
        {path === '/admin' && <AdminPage user={user} isFounder={founder} t={t} />}
        {path !== '/' &&
          path !== '/pricing' &&
          path !== '/changelog' &&
          path !== '/app' &&
          path !== '/support' &&
          path !== '/admin' &&
          !legalMatch && (
            <HomePage
              t={t}
              onNavigate={navigate}
              onDownloadTrack={(file) => analyticsRef.current?.trackFunnel('download', file)}
            />
          )}
      </main>

      {/* Minimal Footer */}
      <footer style={{ borderTop: '1px solid var(--hairline)', backgroundColor: 'var(--s-low)', padding: '22px 24px' }}>
        <div
          style={{
            maxWidth: 1140,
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
          <span>PARRY · Calm focus for Windows</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
            <button
              type="button"
              onClick={() => navigate('/changelog')}
              style={{ background: 'none', border: 'none', color: 'var(--ink-2)', cursor: 'pointer', fontSize: 12.5, padding: 0 }}
            >
              {t('navChangelog')}
            </button>
            {footerLegalLinks.map((item) => (
              <button
                key={item.slug}
                type="button"
                onClick={() => navigate(`/legal/${item.slug}`)}
                style={{ background: 'none', border: 'none', color: 'var(--ink-2)', cursor: 'pointer', fontSize: 12.5, padding: 0 }}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </footer>

      <ConsentBanner
        visible={consentState === null}
        t={t}
        onAllow={() => {
          analyticsRef.current?.setConsent(true);
          setConsentState(true);
          analyticsRef.current?.trackFunnel('visit', path);
        }}
        onEssential={() => {
          analyticsRef.current?.setConsent(false);
          setConsentState(false);
        }}
      />
    </div>
  );
}
