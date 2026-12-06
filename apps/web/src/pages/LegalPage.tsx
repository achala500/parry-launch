
export type LegalSlug = 'privacy' | 'terms' | 'refunds' | 'licenses' | 'safety' | 'dpa';

interface LegalDoc {
  title: string;
  shortLabel: string;
  updated: string;
  summary: string;
  sections: Array<{ heading: string; body: string }>;
}

const LEGAL_DOCS: Record<LegalSlug, LegalDoc> = {
  privacy: {
    title: 'Privacy Policy',
    shortLabel: 'Privacy',
    updated: '2026-12-05',
    summary:
      'How PARRY protects your focus data under GDPR, CCPA/CPRA, and PDPA with local-first processing and opt-in telemetry.',
    sections: [
      {
        heading: '1. Local-only window title and process inspection',
        body: 'PARRY evaluates running application names and active window titles strictly on your local Windows device to apply the focus policies you configure. Window titles, application lists, screen contents, and keystrokes are never uploaded to our servers or shared with third parties.',
      },
      {
        heading: '2. Account data and optional cloud sync',
        body: 'When you sign in to sync across devices, PARRY stores your account email, theme and accent preferences, language choice, focus policies, schedules, and completed session totals in your private account record. If you prefer local mode, your focus history remains on your machine.',
      },
      {
        heading: '3. Opt-in telemetry and data-no-track input masking',
        body: 'Product analytics are disabled by default until you explicitly grant consent. When enabled, PARRY collects only privacy-safe interaction summaries (normalized viewport click grids, route dwell time, navigation funnels, rage-click counts, and runtime error totals). Sensitive fields and text inputs are protected with strict data-no-track input masking so form text, passwords, and personal notes are never captured.',
      },
      {
        heading: '4. Your GDPR, CCPA/CPRA, and PDPA rights',
        body: 'You stay in complete control of your information. At any time from the Account portal or desktop Settings, you can withdraw analytics consent, download a portable copy of your records using Export JSON, or permanently remove your profile, synced policies, and all user-linked telemetry batches with the Delete account cascade purge.',
      },
    ],
  },
  terms: {
    title: 'Terms of Service',
    shortLabel: 'Terms',
    updated: '2026-12-05',
    summary:
      'Clear terms covering your personal Windows software license and responsible use of PARRY.',
    sections: [
      {
        heading: '1. Personal Windows license',
        body: 'Subject to your active plan (Free, Pro, or Lifetime VIP), we grant you a personal, non-exclusive, non-transferable license to install and run PARRY on your own Windows computers for personal or professional focus work.',
      },
      {
        heading: '2. Responsible use',
        body: 'PARRY is designed to help you manage your own attention and local desktop applications on devices you own or are authorized to administer. Please do not redistribute paid builds, circumvent regional pricing checks, automate abusive requests, or use PARRY to interfere with another person’s computer without their consent.',
      },
      {
        heading: '3. Updates and service availability',
        body: 'We publish regular stability and security updates for Windows and the web portal. Core local focus enforcement continues to function offline even if cloud sync is temporarily unreachable.',
      },
    ],
  },
  refunds: {
    title: 'Refund Policy',
    shortLabel: 'Refunds',
    updated: '2026-12-05',
    summary:
      'A straightforward 14-day polite refund guarantee for all paid plans.',
    sections: [
      {
        heading: '1. 14-day polite refund guarantee',
        body: 'If PARRY Pro or Lifetime VIP does not fit your daily workflow, send us a short note through the Support page within 14 days of your purchase. We will issue a full refund back to your original payment method promptly and politely, with no awkward questionnaires.',
      },
      {
        heading: '2. Subscription cancellations',
        body: 'You can cancel recurring monthly or yearly renewals at any time before your next billing date. Your paid plan stays active through the end of the current billing period, and your account returns cleanly to the Free tier afterward without deleting your saved policies.',
      },
    ],
  },
  safety: {
    title: 'Safety & Windows Security',
    shortLabel: 'Safety',
    updated: '2026-12-05',
    summary:
      'How PARRY protects your focus cleanly in user space without kernel drivers or network tampering.',
    sections: [
      {
        heading: '1. Local-first Win32 shield (zero kernel drivers)',
        body: 'PARRY runs entirely as a standard user-mode Windows application using documented Win32 APIs. It installs zero kernel drivers, makes zero modifications to your Windows hosts file, and performs zero DNS or system-proxy tampering. Closing or uninstalling PARRY leaves your operating system and network configuration completely untouched.',
      },
      {
        heading: '2. SHA-256 installer verification',
        body: 'Every official Windows release is published alongside a SHA256SUMS.txt checksum manifest. Before running an installer, you can confirm its integrity in PowerShell with Get-FileHash and compare the resulting digest against the published release checksum.',
      },
      {
        heading: '3. Windows SmartScreen guidance',
        body: 'New desktop releases may occasionally trigger a Windows Defender SmartScreen notice while code-signing reputation builds for a fresh version. Always download PARRY directly from this website or our official GitHub Releases page, verify the SHA-256 hash first, and choose More info followed by Run anyway only after confirming the checksum matches.',
      },
    ],
  },
  dpa: {
    title: 'Data Processing & Subprocessors',
    shortLabel: 'DPA',
    updated: '2026-12-05',
    summary:
      'Transparent overview of the infrastructure providers that help deliver PARRY.',
    sections: [
      {
        heading: '1. Processing scope and minimization',
        body: 'PARRY acts as a data controller for account and billing records, and processes optional cloud-synced focus settings solely to deliver the features you enable. We do not sell personal data or share behavioral profiles with advertising networks.',
      },
      {
        heading: '2. Subprocessor transparency list',
        body: 'We rely on a minimal set of vetted infrastructure partners: Google Cloud / Firebase for Authentication and Firestore cloud sync storage; GitHub Releases for hosting signed Windows installers, update manifests, and SHA-256 checksums; and our Merchant-of-Record payment partner for global checkout processing, invoicing, and VAT/GST tax compliance.',
      },
      {
        heading: '3. Security and deletion guarantees',
        body: 'All network traffic between PARRY and its cloud endpoints uses TLS encryption in transit. When you trigger Delete account in the Account portal, your Firestore user document, synced collections, and user-linked telemetry records are cascade-purged in accordance with our retention commitments.',
      },
    ],
  },
  licenses: {
    title: 'Open Source Licenses',
    shortLabel: 'Licenses',
    updated: '2026-12-05',
    summary:
      'Attribution for the open-source libraries that power PARRY.',
    sections: [
      {
        heading: '1. Core application stack (MIT & Apache-2.0)',
        body: 'PARRY is built with open-source software including React, TypeScript, Vite, Tauri, Rust, sysinfo, serde, and the Firebase JavaScript SDK, each used under its respective MIT or Apache-2.0 license.',
      },
      {
        heading: '2. License notices',
        body: 'All third-party libraries remain the property of their respective authors and contributors. Full license texts are preserved in the source repository and distributed alongside our desktop releases.',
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

      <article className="parry-surface col-span-8" style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div>
          <h1 className="display-tight" style={{ margin: 0, fontSize: 28 }}>{docData.title}</h1>
          <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 4 }}>
            Updated {docData.updated}
          </div>
          <p style={{ margin: '10px 0 0', fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.6 }}>
            {docData.summary}
          </p>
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
