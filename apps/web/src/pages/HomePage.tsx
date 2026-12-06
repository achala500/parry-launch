import {
  IconActivity,
  IconArrowRight,
  IconCheck,
  IconDownload,
  IconLock,
  IconShield,
  type TranslateFn,
} from '@parry/shared';
import { CalmCheckInStudio } from '../components/CalmCheckInStudio';
import { Reveal, onSpecularMove } from '../components/Reveal';

interface HomePageProps {
  t: TranslateFn;
  effectiveTheme?: 'dark' | 'light';
  downloadsEnabled?: boolean;
  onNavigate: (path: string) => void;
  onDownloadTrack: (artifact: string) => void;
}

export function HomePage({
  t,
  effectiveTheme = 'dark',
  downloadsEnabled = true,
  onNavigate,
  onDownloadTrack,
}: HomePageProps) {
  const heroPhoto =
    effectiveTheme === 'light'
      ? '/media/parry_light_porcelain_hero.webp'
      : '/media/parry-cinema-hero.jpg';

  const scrollToCheckIn = () => {
    const target = document.getElementById('calm-checkin');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const downloadCards = [
    {
      id: 'msi',
      title: t('downloadWindowsMsi'),
      subtitle: `${t('versionLabel')} 0.2.0 · Windows 10 / 11`,
      file: 'PARRY_0.2.0_x64_en-US.msi',
      primary: true,
    },
    {
      id: 'exe',
      title: t('downloadWindowsExe'),
      subtitle: `${t('versionLabel')} 0.2.0 · Windows 10 / 11`,
      file: 'PARRY_0.2.0_x64-setup.exe',
      primary: false,
    },
    {
      id: 'ext',
      title: t('extensionDownload'),
      subtitle: `${t('versionLabel')} 0.2.0 · Chrome / Edge`,
      file: 'PARRY-Chrome-Edge-Extension-v0.2.0.zip',
      primary: false,
    },
    {
      id: 'src',
      title: t('sourceDownload'),
      subtitle: `${t('versionLabel')} 0.2.0 · ZIP`,
      file: 'parry-client-source-v0.2.0.zip',
      primary: false,
    },
  ];

  return (
    <div style={{ width: '100%' }} className="parry-enter">
      {/* 1. Full-Bleed Cinema Hero */}
      <section
        style={{
          width: '100%',
          background:
            effectiveTheme === 'light'
              ? 'linear-gradient(180deg, var(--s) 0%, var(--canvas) 100%)'
              : 'linear-gradient(180deg, #0b0d12 0%, var(--canvas) 100%)',
          borderBottom: '1px solid var(--hairline)',
          padding: 'clamp(36px, 6vw, 76px) clamp(16px, 4vw, 32px)',
        }}
      >
        <div
          className="parry-grid-12"
          style={{
            maxWidth: 1200,
            margin: '0 auto',
            alignItems: 'center',
            gap: 32,
          }}
        >
          <div className="col-span-5" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span className="parry-badge parry-badge-accent">
                <IconShield size={13} />
                <span>{t('heroEyebrow')}</span>
              </span>
              <button
                type="button"
                onClick={() => onNavigate('/changelog')}
                className="parry-badge"
                style={{ cursor: 'pointer' }}
                data-track-id="hero-changelog-link"
              >
                <span className="tabular">v0.2.0</span>
                <IconArrowRight size={12} />
              </button>
            </div>

            <h1
              className="display-tight"
              style={{
                margin: 0,
                fontSize: 'clamp(34px, 4.4vw, 54px)',
                lineHeight: 1.06,
                fontWeight: 700,
                color: 'var(--ink)',
              }}
            >
              {t('heroHeadline')}
            </h1>

            <p
              style={{
                margin: 0,
                fontSize: 16,
                color: 'var(--ink-2)',
                lineHeight: 1.65,
                maxWidth: 480,
              }}
            >
              {t('heroSubhead')}
            </p>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 4 }}>
              <a
                href="/downloads/PARRY_0.2.0_x64_en-US.msi"
                download
                className="parry-btn parry-btn-primary parry-btn-lg parry-btn-magnetic"
                style={{ textDecoration: 'none' }}
                data-track-id="hero-download-msi"
                onClick={() => onDownloadTrack('PARRY_0.2.0_x64_en-US.msi')}
              >
                <IconDownload size={16} />
                <span>{t('heroPrimaryCta')}</span>
              </a>

              <button
                type="button"
                className="parry-btn parry-btn-lg parry-btn-magnetic"
                data-track-id="hero-try-checkin"
                onClick={scrollToCheckIn}
              >
                <span>{t('heroSecondaryCta')}</span>
              </button>

              <button
                type="button"
                className="parry-btn parry-btn-ghost parry-btn-lg"
                data-track-id="hero-view-pricing"
                onClick={() => onNavigate('/pricing')}
              >
                <span>{t('navPricing')}</span>
                <IconArrowRight size={15} />
              </button>
            </div>

            <p
              style={{
                margin: '4px 0 0',
                fontSize: 13,
                color: 'var(--ink-2)',
                lineHeight: 1.55,
              }}
            >
              {t('heroMetaNote')}
            </p>
          </div>

          <div className="col-span-7">
            <div
              className="parry-media-frame parry-interactive"
              onPointerMove={onSpecularMove}
              style={{
                aspectRatio: '16 / 10',
                boxShadow:
                  effectiveTheme === 'light'
                    ? '0 24px 60px -28px rgba(15, 23, 42, 0.22)'
                    : '0 28px 68px -24px rgba(0, 0, 0, 0.72)',
              }}
            >
              <img
                src={heroPhoto}
                alt={t('heroHeadline')}
                className="parry-media-zoom"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    effectiveTheme === 'light'
                      ? 'linear-gradient(180deg, transparent 58%, rgba(15, 23, 42, 0.56) 100%)'
                      : 'linear-gradient(180deg, transparent 58%, rgba(9, 10, 13, 0.78) 100%)',
                  pointerEvents: 'none',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: 20,
                  right: 20,
                  bottom: 18,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 10,
                  color: '#f5f7fa',
                  fontSize: 12.5,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                  <span
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 9999,
                      backgroundColor: '#10b981',
                    }}
                  />
                  <span>{t('activeFocusLabel')}</span>
                  <span className="tabular" style={{ opacity: 0.85 }}>
                    45:00
                  </span>
                </span>
                <span className="tabular" style={{ opacity: 0.8 }}>
                  {t('detachCapsule')} · Ctrl+Shift+P
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Story Band 1: Gentle App Shield */}
      <Reveal>
        <section
          style={{
            width: '100%',
            padding: 'clamp(44px, 6vw, 80px) clamp(16px, 4vw, 32px)',
          }}
        >
          <div
            className="parry-grid-12"
            style={{ maxWidth: 1200, margin: '0 auto', alignItems: 'center', gap: 28 }}
          >
            <div className="col-span-7">
              <div
                className="parry-media-frame parry-interactive"
                onPointerMove={onSpecularMove}
                style={{ aspectRatio: '16 / 10' }}
              >
                <img
                  src="/media/parry_evening_study_desk.webp"
                  alt={t('story1Title')}
                  className="parry-media-zoom"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
            </div>

            <div className="col-span-5" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <span className="parry-badge parry-badge-accent">
                  <IconShield size={13} />
                  <span>{t('story1Eyebrow')}</span>
                </span>
              </div>
              <h2
                className="display-tight"
                style={{ margin: 0, fontSize: 'clamp(26px, 3vw, 36px)', fontWeight: 700, lineHeight: 1.12 }}
              >
                {t('story1Title')}
              </h2>
              <p style={{ margin: 0, fontSize: 15, color: 'var(--ink-2)', lineHeight: 1.65 }}>
                {t('story1Body')}
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 4 }}>
                {[
                  { title: t('difficultyStandard'), desc: t('difficultyStandardDesc') },
                  { title: t('difficultyTimeout'), desc: t('difficultyTimeoutDesc') },
                  { title: t('difficultyDeepFocus'), desc: t('difficultyDeepFocusDesc') },
                ].map((mode) => (
                  <div
                    key={mode.title}
                    className="parry-surface-low"
                    style={{ padding: '12px 16px', borderRadius: 14 }}
                  >
                    <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--ink)' }}>
                      {mode.title}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 3, lineHeight: 1.5 }}>
                      {mode.desc}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      {/* 3. Isolated Interactive Calm Check-In Studio */}
      <Reveal>
        <section
          id="calm-checkin"
          style={{
            width: '100%',
            backgroundColor: 'var(--s-low)',
            borderTop: '1px solid var(--hairline)',
            borderBottom: '1px solid var(--hairline)',
            padding: 'clamp(44px, 6vw, 80px) clamp(16px, 4vw, 32px)',
          }}
        >
          <div style={{ maxWidth: 1200, margin: '0 auto' }}>
            <CalmCheckInStudio t={t} />
          </div>
        </section>
      </Reveal>

      {/* 4. Story Band 2: Floating Focus Timer */}
      <Reveal>
        <section
          style={{
            width: '100%',
            padding: 'clamp(44px, 6vw, 80px) clamp(16px, 4vw, 32px)',
          }}
        >
          <div
            className="parry-grid-12"
            style={{ maxWidth: 1200, margin: '0 auto', alignItems: 'center', gap: 28 }}
          >
            <div className="col-span-5" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <span className="parry-badge parry-badge-accent">
                  <IconActivity size={13} />
                  <span>{t('story2Eyebrow')}</span>
                </span>
              </div>
              <h2
                className="display-tight"
                style={{ margin: 0, fontSize: 'clamp(26px, 3vw, 36px)', fontWeight: 700, lineHeight: 1.12 }}
              >
                {t('story2Title')}
              </h2>
              <p style={{ margin: 0, fontSize: 15, color: 'var(--ink-2)', lineHeight: 1.65 }}>
                {t('story2Body')}
              </p>

              <div className="parry-surface-low" style={{ padding: 16, borderRadius: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontWeight: 600, fontSize: 13.5 }}>{t('globalHotkeyLabel')}</span>
                  <span className="parry-badge tabular">Ctrl+Shift+P</span>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.55 }}>
                  {t('globalHotkeyHint')}
                </p>
              </div>
            </div>

            <div className="col-span-7" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div
                className="parry-media-frame parry-interactive"
                onPointerMove={onSpecularMove}
                style={{ aspectRatio: '16 / 9' }}
              >
                <img
                  src="/media/parry_allow_only_workspace.webp"
                  alt={t('story2Title')}
                  className="parry-media-zoom"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>

              <div className="parry-grid-12" style={{ gap: 14, alignItems: 'stretch' }}>
                <div
                  className="parry-media-frame col-span-7"
                  style={{ minHeight: 150, aspectRatio: '16 / 9' }}
                >
                  <img
                    src="/media/parry_focus_complete_desk.webp"
                    alt={t('telemetryTitle')}
                    className="parry-media-zoom"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
                <div
                  className="parry-surface col-span-5"
                  style={{
                    padding: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    gap: 10,
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--ink)' }}>
                    {t('telemetryTitle')}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5, color: 'var(--ink-2)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <IconCheck size={13} />
                      <span>{t('deepWorkHours')}</span>
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <IconCheck size={13} />
                      <span>{t('interceptionsBlocked')}</span>
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <IconCheck size={13} />
                      <span>{t('completionRate')}</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      {/* 5. Story Band 3: Private by Default & Everyday Workspaces Gallery */}
      <Reveal>
        <section
          style={{
            width: '100%',
            backgroundColor: 'var(--s-low)',
            borderTop: '1px solid var(--hairline)',
            borderBottom: '1px solid var(--hairline)',
            padding: 'clamp(44px, 6vw, 80px) clamp(16px, 4vw, 32px)',
          }}
        >
          <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 40 }}>
            <div className="parry-grid-12" style={{ alignItems: 'center', gap: 28 }}>
              <div className="col-span-7">
                <div
                  className="parry-media-frame parry-interactive"
                  onPointerMove={onSpecularMove}
                  style={{ aspectRatio: '16 / 10' }}
                >
                  <img
                    src="/media/parry_dual_pc_studio.webp"
                    alt={t('story3Title')}
                    className="parry-media-zoom"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
              </div>

              <div className="col-span-5" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <div>
                  <span className="parry-badge parry-badge-accent">
                    <IconLock size={13} />
                    <span>{t('story3Eyebrow')}</span>
                  </span>
                </div>
                <h2
                  className="display-tight"
                  style={{ margin: 0, fontSize: 'clamp(26px, 3vw, 36px)', fontWeight: 700, lineHeight: 1.12 }}
                >
                  {t('story3Title')}
                </h2>
                <p style={{ margin: 0, fontSize: 15, color: 'var(--ink-2)', lineHeight: 1.65 }}>
                  {t('story3Body')}
                </p>
                <div style={{ paddingTop: 4 }}>
                  <button
                    type="button"
                    className="parry-btn parry-btn-tonal"
                    data-track-id="story3-open-portal"
                    onClick={() => onNavigate('/app')}
                  >
                    <span>{t('accountHub')}</span>
                    <IconArrowRight size={14} />
                  </button>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <h3 className="display-tight" style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>
                  {t('galleryTitle')}
                </h3>
                <p style={{ margin: '6px 0 0', fontSize: 14.5, color: 'var(--ink-2)' }}>
                  {t('gallerySub')}
                </p>
              </div>

              <div className="parry-grid-12" style={{ gap: 20 }}>
                <div className="col-span-7">
                  <div
                    className="parry-media-frame parry-interactive"
                    onPointerMove={onSpecularMove}
                    style={{ aspectRatio: '16 / 10' }}
                  >
                    <img
                      src="/media/parry_daylight_oak_desk.webp"
                      alt={t('themeLight')}
                      className="parry-media-zoom"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: 16,
                        bottom: 16,
                        padding: '6px 12px',
                        borderRadius: 9999,
                        backgroundColor: 'rgba(15, 23, 42, 0.78)',
                        color: '#f5f7fa',
                        fontSize: 12.5,
                        fontWeight: 500,
                      }}
                    >
                      {t('themeLight')}
                    </div>
                  </div>
                </div>

                <div className="col-span-5">
                  <div
                    className="parry-media-frame parry-interactive"
                    onPointerMove={onSpecularMove}
                    style={{ aspectRatio: '16 / 10', height: '100%' }}
                  >
                    <img
                      src="/media/parry-deflection-sculpt.png"
                      alt={t('themeDark')}
                      className="parry-media-zoom"
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <div
                      style={{
                        position: 'absolute',
                        left: 16,
                        bottom: 16,
                        padding: '6px 12px',
                        borderRadius: 9999,
                        backgroundColor: 'rgba(9, 10, 13, 0.82)',
                        color: '#f5f7fa',
                        fontSize: 12.5,
                        fontWeight: 500,
                      }}
                    >
                      {t('themeDark')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      {/* 6. Verified v0.2.0 Windows Downloads */}
      <Reveal>
        <section
          id="downloads"
          style={{
            width: '100%',
            padding: 'clamp(44px, 6vw, 80px) clamp(16px, 4vw, 32px)',
          }}
        >
          <div
            className="parry-surface"
            style={{
              maxWidth: 1200,
              margin: '0 auto',
              padding: 'clamp(24px, 3.5vw, 38px)',
              display: 'flex',
              flexDirection: 'column',
              gap: 22,
            }}
          >
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div>
                <h2 className="display-tight" style={{ margin: 0, fontSize: 'clamp(24px, 3vw, 32px)', fontWeight: 700 }}>
                  {t('downloadsTitle')}
                </h2>
                <p style={{ margin: '6px 0 0', fontSize: 14.5, color: 'var(--ink-2)', maxWidth: 640, lineHeight: 1.55 }}>
                  {t('downloadSectionSub')}
                </p>
              </div>

              <a
                href="/downloads/SHA256SUMS.txt"
                target="_blank"
                rel="noreferrer"
                className="parry-btn parry-btn-tonal"
                style={{ textDecoration: 'none', height: 36 }}
                data-track-id="downloads-sha256"
              >
                <IconCheck size={14} />
                <span>{t('checksumLabel')}</span>
              </a>
            </div>

            {!downloadsEnabled ? (
              <div className="parry-surface-low" style={{ padding: 20, borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                <span style={{ fontSize: 14, color: 'var(--ink-2)' }}>{t('changelogSubtitle')}</span>
                <button type="button" className="parry-btn parry-btn-primary" onClick={() => onNavigate('/changelog')}>
                  {t('navChangelog')}
                </button>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: 14,
                }}
              >
                {downloadCards.map((card) => (
                  <div
                    key={card.id}
                    className="parry-surface-low parry-interactive"
                    onPointerMove={onSpecularMove}
                    style={{
                      padding: 20,
                      borderRadius: 18,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 16,
                      borderColor: card.primary ? 'var(--accent-border)' : undefined,
                    }}
                  >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                        <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--ink)' }}>
                          {card.title}
                        </span>
                        <span className="parry-badge tabular">v0.2.0</span>
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{card.subtitle}</div>
                    </div>

                    <a
                      href={`/downloads/${card.file}`}
                      download
                      className={`parry-btn parry-btn-magnetic ${card.primary ? 'parry-btn-primary' : ''}`}
                      style={{ textDecoration: 'none', width: '100%' }}
                      data-track-id={`download-${card.file}`}
                      onClick={() => onDownloadTrack(card.file)}
                    >
                      <IconDownload size={14} />
                      <span className="tabular" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {card.file}
                      </span>
                    </a>
                  </div>
                ))}
              </div>
            )}

            <div
              className="parry-surface-low"
              style={{
                padding: '12px 16px',
                borderRadius: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 13,
                color: 'var(--ink-2)',
                lineHeight: 1.55,
              }}
            >
              <span style={{ color: 'var(--status-active)', flexShrink: 0, display: 'flex' }}>
                <IconShield size={16} />
              </span>
              <span>{t('smartScreenNote')}</span>
            </div>
          </div>
        </section>
      </Reveal>
    </div>
  );
}
