import { useEffect, useMemo, useState } from 'react';
import {
  IconCheck,
  IconDownload,
  collection,
  getDocs,
  getFirebaseDb,
  orderBy,
  query,
  type ChangelogEntry,
} from '@parry/shared';
import { Reveal, onSpecularMove } from '../components/Reveal';

const BASELINE_RELEASES: ChangelogEntry[] = [
  {
    id: 'v0.2.0',
    version: '0.2.0',
    title: 'Browser Sign-In, Account Customization Hub, Automated Screening & Signing Pipeline',
    date: '2026-12-06',
    channel: 'stable',
    platforms: ['Windows 11', 'Web Portal', 'Extension'],
    summary:
      'A major platform release introducing one-click browser sign-in for Windows, a full cross-device Account Customization Hub, monotonic clock protection, bespoke 3D studio visuals, and the Linear/Opal-grade Founder Studio.',
    highlights: [
      'Added Browser Google Sign-In for PARRY Desktop via parry:// deep-link and local 127.0.0.1 loopback callback with strict nonce verification.',
      'Launched the live-synced Account Customization Hub with @handle, focus bio, zoom & pan Canvas Avatar Crop Studio, Dark/Light/System theme, and default Session Difficulty.',
      'Added monotonic Rust session timer protection and fail-safe Deep Focus recovery so Windows clock changes cannot bypass or trap a session.',
      'Added 6-hour background OTA update checks reading our private-repo-safe manifest at parry-focus.web.app/downloads/latest.json.',
      'Shipped dual-mode Authenticode SHA-256 + RFC-3161 signing (OV PFX & Azure Artifact Signing) and Microsoft Store submission documentation.',
      'Upgraded the website with bespoke 3D Focus Prism visuals, an interactive Try the Calm Check-In studio, and live site-wide controls.',
    ],
    published: true,
  },
  {
    id: 'v0.1.0',
    version: '0.1.0',
    title: 'Windows 11 Flagship Release & Floating Focus Capsule',
    date: '2026-12-05',
    channel: 'stable',
    platforms: ['Windows 11', 'Web Portal', 'Extension'],
    summary:
      'Initial clean-slate release featuring the frameless Windows 11 desktop shell, living Focus Orb, zero-typing tactile interventions, and 8 global languages.',
    highlights: [
      'Added 3 clear session modes: Standard, Timeout (6s breathe + 2.5s hold), and Deep Focus with System Tray protection.',
      'Introduced the borderless always-on-top Floating Focus Capsule and global Ctrl+Shift+P shortcut.',
      'Shipped 8 global languages (EN, ES, FR, DE, JA, KO, ZH, PT) with native system CJK fonts and Intl formatting.',
      'Added Obsidian Titanium dark mode, Alabaster Studio light mode, and 4 selectable accent presets.',
      'Wired automatic Windows desktop updates and SHA-256 verified installers.',
    ],
    published: true,
  },
];

export function ChangelogPage() {
  const [releases, setReleases] = useState<ChangelogEntry[]>(BASELINE_RELEASES);
  const [platformFilter, setPlatformFilter] = useState<string>('All');
  const [channelFilter, setChannelFilter] = useState<'all' | 'stable' | 'beta'>('all');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const snap = await getDocs(
          query(collection(getFirebaseDb(), 'changelogs'), orderBy('date', 'desc')),
        );
        if (!active || snap.empty) return;
        const remote = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ChangelogEntry, 'id'>) }))
          .filter((r) => r.published);
        if (remote.length > 0) {
          const seen = new Set(remote.map((r) => r.version));
          setReleases([...remote, ...BASELINE_RELEASES.filter((b) => !seen.has(b.version))]);
        }
      } catch {
        // Keep baseline releases cleanly offline
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return releases.filter((r) => {
      const okPlatform = platformFilter === 'All' || r.platforms.includes(platformFilter);
      const okChannel = channelFilter === 'all' || r.channel === channelFilter;
      return okPlatform && okChannel;
    });
  }, [releases, platformFilter, channelFilter]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }} className="parry-enter">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div>
          <h1 className="display-tight" style={{ margin: 0, fontSize: 36, fontWeight: 700 }}>
            Changelog
          </h1>
          <p style={{ margin: '6px 0 0', fontSize: 15, color: 'var(--ink-2)' }}>
            Release notes, improvements, and platform updates for PARRY.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {['All', 'Windows 11', 'Extension', 'Web Portal'].map((p) => (
            <button
              key={p}
              type="button"
              className={`parry-btn ${platformFilter === p ? 'parry-btn-primary' : ''}`}
              style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
              onClick={() => setPlatformFilter(p)}
            >
              {p}
            </button>
          ))}
          {(['all', 'stable', 'beta'] as const).map((c) => (
            <button
              key={c}
              type="button"
              className={`parry-btn ${channelFilter === c ? 'parry-btn-tonal' : 'parry-btn-ghost'}`}
              style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
              onClick={() => setChannelFilter(c)}
            >
              {c === 'all' ? 'All channels' : c}
            </button>
          ))}
        </div>
      </div>

      {/* Animated Timeline Rail */}
      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 20, paddingLeft: 24 }}>
        <div
          style={{
            position: 'absolute',
            left: 7,
            top: 8,
            bottom: 8,
            width: 2,
            backgroundColor: 'var(--hairline-strong)',
          }}
        />

        {filtered.map((rel, idx) => (
          <Reveal key={rel.id ?? rel.version} delayMs={idx * 45}>
            <article
              className="parry-surface parry-interactive"
              onPointerMove={onSpecularMove}
              style={{ padding: 28, position: 'relative', display: 'flex', flexDirection: 'column', gap: 16 }}
            >
              <span
                style={{
                  position: 'absolute',
                  left: -22,
                  top: 32,
                  width: 12,
                  height: 12,
                  borderRadius: 9999,
                  backgroundColor: rel.channel === 'stable' ? 'var(--accent)' : 'var(--status-warn)',
                  border: '2px solid var(--canvas)',
                }}
              />

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="parry-badge parry-badge-accent tabular">v{rel.version}</span>
                  <span className={`parry-badge ${rel.channel === 'stable' ? 'parry-badge-active' : 'parry-badge-warn'}`}>
                    {rel.channel}
                  </span>
                  {rel.platforms.map((pl) => (
                    <span key={pl} className="parry-badge">{pl}</span>
                  ))}
                </div>
                <span className="tabular" style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{rel.date}</span>
              </div>

              <div>
                <h2 className="display-tight" style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>
                  {rel.title}
                </h2>
                <p style={{ margin: '8px 0 0', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>
                  {rel.summary}
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {rel.highlights.map((h) => (
                  <div key={h} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 13.5 }}>
                    <span style={{ color: 'var(--status-active)', marginTop: 3, display: 'flex' }}>
                      <IconCheck size={14} />
                    </span>
                    <span>{h}</span>
                  </div>
                ))}
              </div>

              <div style={{ paddingTop: 8, borderTop: '1px solid var(--hairline)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <a
                  href={`/downloads/PARRY_${rel.version}_x64_en-US.msi`}
                  download
                  className="parry-btn parry-btn-tonal"
                  style={{ textDecoration: 'none', height: 34, fontSize: 12.5 }}
                >
                  <IconDownload size={14} />
                  Download v{rel.version} (.msi)
                </a>
                <a
                  href={`/downloads/PARRY_${rel.version}_x64-setup.exe`}
                  download
                  className="parry-btn"
                  style={{ textDecoration: 'none', height: 34, fontSize: 12.5 }}
                >
                  Download v{rel.version} (.exe)
                </a>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
