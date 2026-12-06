import {
  IconArrowRight,
  IconCheck,
  IconDownload,
  IconShield,
  type TranslationKey,
} from '@parry/shared';

interface HomePageProps {
  t: (key: TranslationKey) => string;
  onNavigate: (path: string) => void;
  onDownloadTrack: (artifact: string) => void;
}

const ARTIFACTS = [
  {
    name: 'Windows Installer (.msi)',
    file: 'PARRY_0.1.0_x64_en-US.msi',
    desc: 'Recommended installer for Windows 10 and Windows 11 (64-bit).',
  },
  {
    name: 'Windows Setup (.exe)',
    file: 'PARRY_0.1.0_x64-setup.exe',
    desc: 'Standard executable setup wizard for quick installation.',
  },
  {
    name: 'Chrome & Edge Extension (.zip)',
    file: 'PARRY-Chrome-Edge-Extension-v0.1.0.zip',
    desc: 'Companion browser package for Chromium-based browsers.',
  },
  {
    name: 'Windows 11 Build & Signing Kit (.zip)',
    file: 'PARRY-Windows11-Build-And-Signing-Kit-v0.1.0.zip',
    desc: 'Packaging scripts for custom enterprise or local builds.',
  },
  {
    name: 'Client Source Archive (.zip)',
    file: 'parry-client-source-v0.1.0.zip',
    desc: 'Source package for inspection and independent verification.',
  },
];

export function HomePage({ t, onNavigate, onDownloadTrack }: HomePageProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }} className="parry-enter">
      {/* Asymmetric 7/5 Flagship Hero */}
      <section className="parry-grid-12" style={{ alignItems: 'center' }}>
        <div className="col-span-7" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <span className="parry-badge parry-badge-accent" style={{ width: 'fit-content' }}>
            <IconShield size={13} />
            Windows 11 Ready · v0.1.0
          </span>

          <h1
            className="display-tight"
            style={{
              margin: 0,
              fontSize: 'clamp(34px, 5vw, 52px)',
              lineHeight: 1.08,
              fontWeight: 700,
            }}
          >
            {t('heroHeadline')}
          </h1>

          <p style={{ margin: 0, fontSize: 16, color: 'var(--ink-2)', maxWidth: 540, lineHeight: 1.6 }}>
            {t('heroSubhead')}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, paddingTop: 4 }}>
            <a
              href="/downloads/PARRY_0.1.0_x64_en-US.msi"
              download
              className="parry-btn parry-btn-primary parry-btn-lg"
              style={{ textDecoration: 'none' }}
              data-track-id="hero-download-msi"
              onClick={() => onDownloadTrack('PARRY_0.1.0_x64_en-US.msi')}
            >
              <IconDownload size={16} />
              {t('downloadWindowsMsi')}
            </a>
            <a
              href="/downloads/PARRY_0.1.0_x64-setup.exe"
              download
              className="parry-btn parry-btn-lg"
              style={{ textDecoration: 'none' }}
              data-track-id="hero-download-exe"
              onClick={() => onDownloadTrack('PARRY_0.1.0_x64-setup.exe')}
            >
              {t('downloadWindowsExe')}
            </a>
            <button
              type="button"
              className="parry-btn parry-btn-ghost parry-btn-lg"
              data-track-id="hero-view-pricing"
              onClick={() => onNavigate('/pricing')}
            >
              {t('navPricing')}
              <IconArrowRight size={15} />
            </button>
          </div>
        </div>

        {/* Right 5 cols: Living Focus Orb Preview */}
        <div
          className="parry-surface col-span-5"
          style={{
            padding: 32,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 20,
          }}
        >
          <div style={{ position: 'relative', width: 220, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="220" height="220" viewBox="0 0 220 220" className="parry-orb-active" style={{ position: 'absolute', inset: 0 }}>
              <defs>
                <radialGradient id="webHeroOrb" cx="50%" cy="45%" r="55%">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="var(--canvas)" stopOpacity="0" />
                </radialGradient>
                <linearGradient id="webHeroRing" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--accent)" />
                  <stop offset="100%" stopColor="var(--status-active)" />
                </linearGradient>
              </defs>
              <circle cx="110" cy="110" r="104" fill="url(#webHeroOrb)" />
              <circle cx="110" cy="110" r="88" fill="none" stroke="var(--s-high)" strokeWidth="7" />
              <circle
                cx="110"
                cy="110"
                r="88"
                fill="none"
                stroke="url(#webHeroRing)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 88}
                strokeDashoffset={2 * Math.PI * 88 * 0.28}
                transform="rotate(-90 110 110)"
              />
            </svg>
            <div style={{ textAlign: 'center', position: 'relative' }}>
              <div className="tabular display-tight" style={{ fontSize: 36, fontWeight: 700 }}>
                42:00
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>{t('difficultyDeepFocus')}</div>
            </div>
          </div>

          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
            {[
              'Calm 6-second breathing check-in with zero typing',
              'Floating focus capsule that stays gently out of your way',
              'Honest progress charts built only from completed sessions',
            ].map((line) => (
              <div key={line} style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-2)' }}>
                <span style={{ color: 'var(--status-active)', display: 'flex' }}>
                  <IconCheck size={14} />
                </span>
                <span>{line}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Downloads Section (All 5 Verified Artifacts) */}
      <section className="parry-surface-low" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>
            {t('downloadsTitle')}
          </h2>
          <a
            href="/downloads/SHA256SUMS.txt"
            target="_blank"
            rel="noreferrer"
            className="parry-badge tabular"
            style={{ textDecoration: 'none' }}
          >
            SHA256SUMS.txt
          </a>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {ARTIFACTS.map((item) => (
            <div
              key={item.file}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '14px 16px',
                borderRadius: 14,
                backgroundColor: 'var(--s)',
                border: '1px solid var(--hairline)',
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{item.name}</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>{item.desc}</div>
              </div>
              <a
                href={`/downloads/${item.file}`}
                download
                className="parry-btn"
                style={{ textDecoration: 'none' }}
                data-track-id={`download-${item.file}`}
                onClick={() => onDownloadTrack(item.file)}
              >
                <IconDownload size={14} />
                <span className="tabular" style={{ fontSize: 12 }}>{item.file}</span>
              </a>
            </div>
          ))}
        </div>

        <p style={{ margin: 0, fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>
          {t('smartScreenNote')}
        </p>
      </section>
    </div>
  );
}
