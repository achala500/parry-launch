
export type LegalSlug = 'privacy' | 'terms' | 'refunds' | 'licenses' | 'safety';

const LEGAL_DOCS: Record<LegalSlug, { title: string; updated: string; sections: Array<{ heading: string; body: string }> }> = {
  privacy: {
    title: 'Privacy Policy',
    updated: '2026-12-05',
    sections: [
      {
        heading: '1. What we collect',
        body: 'PARRY stores your account email, theme/language preferences, focus policies, schedules, and completed session records when cloud sync is enabled. In local mode, your focus data stays on your Windows device.',
      },
      {
        heading: '2. Consent-based product analytics & interaction diagnostics',
        body: 'Only if you explicitly opt in, PARRY records privacy-safe interaction telemetry (normalized click coordinates, page dwell time, navigation funnels, rage-click hotspots, and runtime error counts) in batched summaries. We never capture keystrokes, passwords, form text, or personal input values (enforced with strict input masking).',
      },
      {
        heading: '3. Your GDPR, CCPA & PDPA rights',
        body: 'You can change your analytics consent at any time in Settings or the Account Portal, export a JSON copy of your account and telemetry summary, or permanently delete your account and all user-linked telemetry records.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: '2026-12-05',
    sections: [
      {
        heading: '1. License to use PARRY',
        body: 'We grant you a personal, non-transferable license to install and run PARRY on your Windows computers according to your selected plan.',
      },
      {
        heading: '2. Responsible use',
        body: 'PARRY helps you manage your own attention and running applications on your own machine. Please do not attempt to bypass regional pricing checks or misuse shared services.',
      },
    ],
  },
  refunds: {
    title: 'Refund Policy',
    updated: '2026-12-05',
    sections: [
      {
        heading: '14-day polite refund guarantee',
        body: 'If PARRY Pro or Lifetime VIP is not the right fit for your workflow, contact us through the Support page within 14 days of purchase for a full refund.',
      },
    ],
  },
  licenses: {
    title: 'Open Source Licenses',
    updated: '2026-12-05',
    sections: [
      {
        heading: 'Third-party software',
        body: 'PARRY is built with React, Vite, Tauri, Rust, sysinfo, and Firebase SDKs under their respective MIT and Apache-2.0 licenses.',
      },
    ],
  },
  safety: {
    title: 'Safety & Windows Security',
    updated: '2026-12-05',
    sections: [
      {
        heading: 'Local-first process shielding',
        body: 'PARRY only inspects running application names and active window titles locally on your computer to enforce the focus policies you create. No screen recordings or keystrokes ever leave your device.',
      },
      {
        heading: 'Verifying downloads',
        body: 'Every release includes a SHA256SUMS.txt checksum list so you can verify your Windows installer before running it.',
      },
    ],
  },
};

export function LegalPage({ slug, onNavigate }: { slug: LegalSlug; onNavigate: (path: string) => void }) {
  const docData = LEGAL_DOCS[slug] ?? LEGAL_DOCS.privacy;

  return (
    <div className="parry-grid-12 parry-enter">
      <aside className="parry-surface-low col-span-4" style={{ padding: 20, height: 'fit-content', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {(Object.keys(LEGAL_DOCS) as LegalSlug[]).map((key) => (
          <button
            key={key}
            type="button"
            className={`parry-btn ${key === slug ? 'parry-btn-tonal' : 'parry-btn-ghost'}`}
            style={{ justifyContent: 'flex-start' }}
            onClick={() => onNavigate(`/legal/${key}`)}
          >
            {LEGAL_DOCS[key].title}
          </button>
        ))}
      </aside>

      <article className="parry-surface col-span-8" style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <h1 className="display-tight" style={{ margin: 0, fontSize: 28 }}>{docData.title}</h1>
          <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 4 }}>
            Updated {docData.updated}
          </div>
        </div>

        {docData.sections.map((sec) => (
          <section key={sec.heading} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{sec.heading}</h2>
            <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.65 }}>{sec.body}</p>
          </section>
        ))}
      </article>
    </div>
  );
}
