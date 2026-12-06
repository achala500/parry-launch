import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  HOVER_LIFT,
  IconArrowRight,
  IconCheck,
  IconDownload,
  IconShield,
  OpticalPrismCanvas,
  SPRING_DEFAULT,
  SPRING_FAST,
  STAGGER_CONTAINER,
  STAGGER_ITEM,
  TAP_PRESS,
  useMagneticPull,
  type TranslateFn,
} from '@parry/shared';
import { ChapterRail } from '../components/ChapterRail';
import { CursorHalo } from '../components/CursorHalo';
import { InteractiveCinema } from '../components/InteractiveCinema';

gsap.registerPlugin(ScrollTrigger);

interface HomePageProps {
  t: TranslateFn;
  effectiveTheme?: 'dark' | 'light';
  downloadsEnabled?: boolean;
  onNavigate: (path: string) => void;
  onDownloadTrack: (artifact: string) => void;
}

export function HomePage({
  t,
  downloadsEnabled = true,
  onNavigate,
  onDownloadTrack,
}: HomePageProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);
  const primaryMag = useMagneticPull<HTMLAnchorElement>(5);
  const secondaryMag = useMagneticPull<HTMLButtonElement>(4);

  useEffect(() => {
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let lenis: Lenis | null = null;
    const ctx = gsap.context(() => {
      if (!reduced) {
        // Frame 1 crisp <0.85s aperture reveal
        gsap.from('.hero-aperture', {
          y: 16,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: 'power3.out',
          clearProps: 'transform,opacity',
        });

        // Laser divider hairline wipes
        gsap.utils.toArray<HTMLElement>('.manifesto-laser').forEach((line) => {
          gsap.fromTo(
            line,
            { scaleX: 0, transformOrigin: 'left center' },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: line,
                start: 'top 90%',
                end: 'top 65%',
                scrub: 0.4,
              },
            },
          );
        });

        // Scroll-Lit Manifesto statements
        gsap.utils.toArray<HTMLElement>('.manifesto-statement').forEach((el) => {
          gsap.fromTo(
            el,
            { opacity: 0.24 },
            {
              opacity: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: el,
                start: 'top 85%',
                end: 'top 45%',
                scrub: 0.35,
              },
            },
          );
        });
      }
    }, rootRef);

    if (!reduced) {
      lenis = new Lenis({
        duration: 1.05,
        smoothWheel: true,
        easing: (x) => Math.min(1, 1.001 - Math.pow(2, -10 * x)),
      });

      const onLenisScroll = ({ progress }: { progress: number }) => {
        ScrollTrigger.update();
        setScrollProgress(progress);
      };
      lenis.on('scroll', onLenisScroll);

      const tickerFn = (time: number) => {
        lenis?.raf(time * 1000);
      };
      gsap.ticker.add(tickerFn);
      gsap.ticker.lagSmoothing(0);

      return () => {
        gsap.ticker.remove(tickerFn);
        lenis?.off('scroll', onLenisScroll);
        lenis?.destroy();
        ctx.revert();
      };
    }

    return () => {
      ctx.revert();
    };
  }, []);

  const scrollToCinema = () => {
    const el = document.getElementById('cinema');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const downloadRows = [
    {
      id: 'msi',
      title: t('downloadWindowsMsi'),
      platform: 'Windows 10 / 11 (x64) · Custom EULA, WebView2 Embedded',
      file: 'PARRY_0.4.0_x64_en-US.msi',
      primary: true,
    },
    {
      id: 'exe',
      title: t('downloadWindowsExe'),
      platform: 'Windows 10 / 11 (x64) · Offline NSIS Setup & Auto-Updater',
      file: 'PARRY_0.4.0_x64-setup.exe',
      primary: false,
    },
    {
      id: 'ext',
      title: t('extensionDownload'),
      platform: 'Microsoft Edge / Google Chrome MV3',
      file: 'PARRY-Chrome-Edge-Extension-v0.4.0.zip',
      primary: false,
    },
    {
      id: 'src',
      title: t('sourceDownload'),
      platform: 'Full Source Archive + Checksums',
      file: 'parry-client-source-v0.4.0.zip',
      primary: false,
    },
  ];

  const manifestoItems = [
    {
      num: '01',
      eyebrow: t('story1Eyebrow'),
      title: t('story1Title'),
      body: t('story1Body'),
    },
    {
      num: '02',
      eyebrow: t('telemetryTitle'),
      title: 'Automatic idle-aware Screen Time that stays private.',
      body: 'Samples foreground windows locally every 2 seconds, resets automatically after 2 minutes away, and never uploads window titles.',
    },
    {
      num: '03',
      eyebrow: t('footerSecurity'),
      title: 'Non-destructive shielding with an Emergency Override valve.',
      body: 'Only minimizes distracted windows cleanly via Windows UI messages, never terminates work, and always exposes a 10-second calm override.',
    },
  ];

  return (
    <div ref={rootRef} style={{ width: '100%' }}>
      <CursorHalo />
      <ChapterRail
        chapters={[
          { id: 'hero', label: t('navHome') },
          { id: 'manifesto', label: t('story1Eyebrow') },
          { id: 'cinema', label: t('walkthroughStep4Title') },
          { id: 'downloads', label: t('downloadsTitle') },
        ]}
      />

      {/* 1. Asymmetric 7 / 5 Frame 1 Obsidian Editorial Hero */}
      <section
        id="hero"
        className="parry-grain"
        style={{
          width: '100%',
          minHeight: 'calc(100svh - 70px)',
          display: 'flex',
          alignItems: 'center',
          padding: 'clamp(36px, 5vw, 72px) clamp(16px, 4vw, 32px)',
          borderBottom: '1px solid var(--hairline)',
          backgroundColor: 'var(--canvas)',
        }}
      >
        <div
          className="parry-grid-12"
          style={{ maxWidth: 1180, width: '100%', margin: '0 auto', alignItems: 'center', gap: 36 }}
        >
          <div className="col-span-7" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div className="hero-aperture" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="parry-badge parry-badge-accent">
                <IconShield size={13} />
                <span>{t('heroEyebrow')}</span>
              </span>
              <motion.button
                whileHover={{ y: -1, scale: 1.03 }}
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                type="button"
                onClick={() => onNavigate('/changelog')}
                className="parry-badge"
                style={{ cursor: 'pointer' }}
                data-cursor="Notes"
                data-track-id="hero-changelog-link"
              >
                <span className="tabular">v0.4.0</span>
                <IconArrowRight size={12} />
              </motion.button>
            </div>

            <h1
              className="hero-aperture display-tight"
              style={{
                margin: 0,
                fontSize: 'clamp(38px, 5.2vw, 64px)',
                lineHeight: 1.03,
                fontWeight: 700,
                letterSpacing: '-0.04em',
                color: 'var(--ink)',
              }}
            >
              {t('heroHeadline')}
            </h1>

            <p
              className="hero-aperture"
              style={{
                margin: 0,
                fontSize: 16.5,
                color: 'var(--ink-2)',
                lineHeight: 1.6,
                maxWidth: 540,
              }}
            >
              {t('heroSubhead')}
            </p>

            <div className="hero-aperture" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, paddingTop: 4 }}>
              <motion.a
                ref={primaryMag.ref}
                whileHover={{ y: -2, scale: 1.015 }}
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                style={{ ...primaryMag.style, textDecoration: 'none' }}
                onPointerMove={primaryMag.onPointerMove}
                onPointerLeave={primaryMag.onPointerLeave}
                href="/downloads/PARRY_0.4.0_x64_en-US.msi"
                download
                data-cursor="MSI · 64-bit"
                data-track-id="hero-download-msi"
                className="parry-btn parry-btn-primary parry-btn-lg"
                onClick={() => onDownloadTrack('PARRY_0.4.0_x64_en-US.msi')}
              >
                <IconDownload size={16} />
                <span>{t('heroPrimaryCta')}</span>
              </motion.a>

              <motion.button
                ref={secondaryMag.ref}
                whileHover={{ y: -1, scale: 1.015 }}
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                style={secondaryMag.style}
                onPointerMove={secondaryMag.onPointerMove}
                onPointerLeave={secondaryMag.onPointerLeave}
                type="button"
                className="parry-btn parry-btn-tonal parry-btn-lg"
                data-cursor="Preview"
                data-track-id="hero-try-checkin"
                onClick={scrollToCinema}
              >
                <span>{t('heroSecondaryCta')}</span>
              </motion.button>

              <motion.button
                whileHover={{ x: 2 }}
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                type="button"
                className="parry-btn parry-btn-ghost parry-btn-lg"
                data-track-id="hero-view-pricing"
                onClick={() => onNavigate('/pricing')}
              >
                <span>{t('navPricing')}</span>
                <IconArrowRight size={15} />
              </motion.button>
            </div>

            <div
              className="hero-aperture"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 14,
                fontSize: 12.5,
                color: 'var(--ink-2)',
                paddingTop: 6,
              }}
            >
              <span>{t('heroMetaNote')}</span>
              <a
                href="/downloads/SHA256SUMS.txt"
                target="_blank"
                rel="noreferrer"
                className="tabular"
                style={{ color: 'var(--accent-text)', textDecoration: 'none' }}
              >
                {t('checksumLabel')}
              </a>
            </div>
          </div>

          <div
            className="col-span-5 hero-aperture"
            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}
          >
            <div
              className="parry-surface"
              style={{
                width: '100%',
                maxWidth: 400,
                padding: 28,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 16,
              }}
            >
              <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="parry-badge parry-badge-active tabular">
                  45:00 · {t('difficultyDeepFocus')}
                </span>
                <span className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                  400ms Shield
                </span>
              </div>

              <OpticalPrismCanvas
                size={272}
                active
                difficulty="deep_focus"
                progress={0.42 + scrollProgress * 0.45}
                scrollProgress={scrollProgress}
                interactive
              />

              <div
                className="parry-surface-low"
                style={{
                  width: '100%',
                  padding: '12px 14px',
                  borderRadius: 14,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 12.5,
                }}
              >
                <span style={{ color: 'var(--ink-2)' }}>{t('story1Eyebrow')}</span>
                <span className="tabular" style={{ color: 'var(--status-active)', fontWeight: 600 }}>
                  Non-destructive · Ctrl+Shift+P
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Scroll-Lit Calm Manifesto */}
      <section
        id="manifesto"
        style={{
          width: '100%',
          padding: 'clamp(48px, 6vw, 88px) clamp(16px, 4vw, 32px)',
          backgroundColor: 'var(--canvas)',
        }}
      >
        <div style={{ maxWidth: 1180, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 36 }}>
          {manifestoItems.map((item) => (
            <div key={item.num} style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
              <div
                className="manifesto-laser"
                style={{ height: 1, width: '100%', backgroundColor: 'var(--hairline-strong)' }}
              />
              <div className="parry-grid-12 manifesto-statement" style={{ alignItems: 'baseline', gap: 20 }}>
                <div className="col-span-4" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="tabular" style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 600 }}>
                    {item.num}
                  </span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-2)' }}>{item.eyebrow}</span>
                </div>
                <div className="col-span-8" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <h2
                    className="display-tight"
                    style={{ margin: 0, fontSize: 'clamp(22px, 2.8vw, 32px)', fontWeight: 700, lineHeight: 1.15 }}
                  >
                    {item.title}
                  </h2>
                  <p style={{ margin: 0, fontSize: 15, color: 'var(--ink-2)', lineHeight: 1.65, maxWidth: 640 }}>
                    {item.body}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Interactive Product Cinema */}
      <InteractiveCinema t={t} />

      {/* 4. Asymmetric Verified v0.4.0 Downloads & Legal Safety Specification */}
      <section
        id="downloads"
        style={{
          width: '100%',
          padding: 'clamp(48px, 6vw, 88px) clamp(16px, 4vw, 32px)',
          backgroundColor: 'var(--canvas)',
        }}
      >
        <div className="parry-grid-12" style={{ maxWidth: 1180, margin: '0 auto', gap: 28, alignItems: 'start' }}>
          <div className="col-span-5" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <h2 className="display-tight" style={{ margin: 0, fontSize: 'clamp(28px, 3.4vw, 38px)', fontWeight: 700 }}>
              {t('downloadsTitle')}
            </h2>
            <p style={{ margin: 0, fontSize: 15, color: 'var(--ink-2)', lineHeight: 1.65 }}>
              {t('downloadSectionSub')}
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <motion.a
                whileHover={{ y: -1, scale: 1.015 }}
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                href="/downloads/SHA256SUMS.txt"
                target="_blank"
                rel="noreferrer"
                className="parry-btn parry-btn-tonal"
                style={{ textDecoration: 'none' }}
                data-track-id="downloads-sha256"
              >
                <IconCheck size={14} />
                <span>{t('checksumLabel')}</span>
              </motion.a>
              <motion.button
                whileHover={{ y: -1, scale: 1.015 }}
                whileTap={TAP_PRESS}
                transition={SPRING_FAST}
                type="button"
                className="parry-btn"
                onClick={() => onNavigate('/legal/safety')}
              >
                <IconShield size={14} />
                <span>{t('footerSecurity')}</span>
              </motion.button>
            </div>
            <div
              className="parry-surface-low"
              style={{ padding: 14, borderRadius: 14, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.55 }}
            >
              {t('smartScreenNote')}
            </div>
          </div>

          <motion.div
            className="col-span-7"
            variants={STAGGER_CONTAINER}
            initial="initial"
            whileInView="animate"
            viewport={{ once: true, amount: 0.15 }}
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            {!downloadsEnabled ? (
              <div className="parry-surface" style={{ padding: 24, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <span style={{ fontSize: 14, color: 'var(--ink-2)' }}>{t('changelogSubtitle')}</span>
                <motion.button
                  whileTap={TAP_PRESS}
                  transition={SPRING_FAST}
                  type="button"
                  className="parry-btn parry-btn-primary"
                  onClick={() => onNavigate('/changelog')}
                >
                  {t('navChangelog')}
                </motion.button>
              </div>
            ) : (
              downloadRows.map((row) => {
                const isJustClicked = downloadedId === row.id;
                return (
                  <motion.div
                    key={row.id}
                    variants={STAGGER_ITEM}
                    whileHover={HOVER_LIFT}
                    transition={SPRING_DEFAULT}
                    className="parry-surface"
                    style={{
                      padding: '16px 20px',
                      borderRadius: 18,
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 14,
                      borderColor: isJustClicked
                        ? 'var(--status-active)'
                        : row.primary
                          ? 'var(--accent-border)'
                          : undefined,
                    }}
                  >
                    <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 700, fontSize: 15 }}>{row.title}</span>
                        <span className="parry-badge parry-badge-accent tabular">v0.4.0</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 4 }}>{row.platform}</div>
                    </div>
                    <motion.a
                      whileHover={{ y: -1, scale: 1.02 }}
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      href={`/downloads/${row.file}`}
                      download
                      className={`parry-btn ${row.primary ? 'parry-btn-primary' : ''}`}
                      style={{ textDecoration: 'none' }}
                      data-track-id={`download-${row.file}`}
                      onClick={() => {
                        setDownloadedId(row.id);
                        onDownloadTrack(row.file);
                        window.setTimeout(() => {
                          setDownloadedId((cur) => (cur === row.id ? null : cur));
                        }, 3600);
                      }}
                    >
                      <AnimatePresence mode="wait" initial={false}>
                        {isJustClicked ? (
                          <motion.span
                            key="done"
                            initial={{ scale: 0.7, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.7, opacity: 0 }}
                            transition={SPRING_FAST}
                            style={{ display: 'inline-flex', color: row.primary ? '#fff' : 'var(--status-active)' }}
                          >
                            <IconCheck size={14} />
                          </motion.span>
                        ) : (
                          <motion.span
                            key="dl"
                            initial={{ scale: 0.85, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.85, opacity: 0 }}
                            transition={SPRING_FAST}
                            style={{ display: 'inline-flex' }}
                          >
                            <IconDownload size={14} />
                          </motion.span>
                        )}
                      </AnimatePresence>
                      <span className="tabular" style={{ fontSize: 12.5 }}>
                        {isJustClicked ? 'Downloading v0.4.0...' : row.file}
                      </span>
                    </motion.a>
                  </motion.div>
                );
              })
            )}
          </motion.div>
        </div>
      </section>
    </div>
  );
}
