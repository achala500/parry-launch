import React, { useEffect, useState } from 'react';
import {
  IconCheck,
  addDoc,
  collection,
  getDocs,
  getFirebaseDb,
  orderBy,
  query,
  where,
  type FeedbackCategory,
  type FeedbackPlatform,
  type FeedbackPriority,
  type FeedbackTicket,
  type TranslationKey,
  type User,
} from '@parry/shared';

interface SupportPageProps {
  user: User | null;
  t: (key: TranslationKey) => string;
}

const PLATFORMS: Array<{ id: FeedbackPlatform; label: string }> = [
  { id: 'windows_11', label: 'Windows 11' },
  { id: 'windows_10', label: 'Windows 10' },
  { id: 'browser_extension', label: 'Chrome / Edge Extension' },
  { id: 'web_portal', label: 'Web Portal' },
];

const CATEGORIES: Array<{ id: FeedbackCategory; label: string }> = [
  { id: 'feature', label: 'Feature idea' },
  { id: 'bug', label: 'Bug report' },
  { id: 'billing', label: 'Billing question' },
  { id: 'support', label: 'General help' },
];

const PRIORITIES: Array<{ id: FeedbackPriority; label: string }> = [
  { id: 'low', label: 'Low' },
  { id: 'normal', label: 'Normal' },
  { id: 'high', label: 'High' },
];

export function SupportPage({ user, t }: SupportPageProps) {
  const [email, setEmail] = useState(user?.email ?? '');
  const [platform, setPlatform] = useState<FeedbackPlatform>('windows_11');
  const [category, setCategory] = useState<FeedbackCategory>('feature');
  const [priority, setPriority] = useState<FeedbackPriority>('normal');
  const [appVersion, setAppVersion] = useState('0.2.0');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [myTickets, setMyTickets] = useState<FeedbackTicket[]>([]);

  useEffect(() => {
    if (user?.email) setEmail(user.email);
  }, [user]);

  const loadMine = async () => {
    if (!user) return;
    try {
      const snap = await getDocs(
        query(
          collection(getFirebaseDb(), 'feedback'),
          where('uid', '==', user.uid),
          orderBy('createdAt', 'desc'),
        ),
      );
      setMyTickets(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FeedbackTicket, 'id'>) })));
    } catch {
      // ignore if index is still building
    }
  };

  useEffect(() => {
    void loadMine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const ticket: FeedbackTicket = {
        uid: user?.uid ?? null,
        email: email.trim(),
        category,
        platform,
        priority,
        appVersion: appVersion.trim() || '0.1.0',
        subject: subject.trim(),
        message: message.trim(),
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      await addDoc(collection(getFirebaseDb(), 'feedback'), ticket);
      setSubmitted(true);
      setSubject('');
      setMessage('');
      void loadMine();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send your message right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="parry-grid-12 parry-enter">
      {/* Left 7 cols: Rich Multi-Platform Feedback Form */}
      <section className="parry-surface col-span-7" style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <h1 className="display-tight" style={{ margin: 0, fontSize: 30, fontWeight: 700 }}>{t('supportTitle')}</h1>
          <p style={{ margin: '6px 0 0', color: 'var(--ink-2)', fontSize: 14.5 }}>{t('supportSubtitle')}</p>
        </div>

        {submitted && (
          <div className="parry-surface-low" style={{ padding: 14, borderRadius: 12, color: 'var(--status-active)', fontSize: 13.5, display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconCheck size={16} />
            <span>{t('ticketSubmitted')}</span>
          </div>
        )}
        {error && <div style={{ fontSize: 13, color: 'var(--status-danger)' }}>{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--ink-2)', marginBottom: 8 }}>Platform</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {PLATFORMS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`parry-btn ${platform === p.id ? 'parry-btn-primary' : ''}`}
                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                  onClick={() => setPlatform(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, color: 'var(--ink-2)', marginBottom: 8 }}>Topic</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`parry-btn ${category === c.id ? 'parry-btn-tonal' : ''}`}
                  style={{ height: 34, padding: '0 12px', fontSize: 12.5 }}
                  onClick={() => setCategory(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 130px', gap: 10 }}>
            <input
              type="email"
              required
              data-no-track="true"
              className="parry-input"
              placeholder={t('emailLabel')}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="text"
              data-no-track="true"
              className="parry-input tabular"
              placeholder="Version"
              value={appVersion}
              onChange={(e) => setAppVersion(e.target.value)}
            />
            <select
              data-no-track="true"
              className="parry-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as FeedbackPriority)}
            >
              {PRIORITIES.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  Priority: {pr.label}
                </option>
              ))}
            </select>
          </div>

          <input
            type="text"
            required
            data-no-track="true"
            className="parry-input"
            placeholder="Short summary"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />

          <textarea
            required
            data-no-track="true"
            className="parry-textarea"
            placeholder="Share details, steps to reproduce, or what you would like to see next..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            style={{ minHeight: 128 }}
          />

          <button type="submit" disabled={busy} className="parry-btn parry-btn-primary parry-btn-lg" data-track-id="support-submit">
            {t('submitTicket')}
          </button>
        </form>
      </section>

      {/* Right 5 cols: Your Recent Submissions & Response Times */}
      <aside className="parry-surface-low col-span-5" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ fontWeight: 600, fontSize: 15 }}>Your recent messages</div>
        {!user ? (
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.6 }}>
            Sign in on the Account page to view live status updates and replies for your submitted feedback.
          </p>
        ) : myTickets.length === 0 ? (
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)' }}>
            No messages submitted from this account yet.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {myTickets.map((tk) => (
              <div key={tk.id} className="parry-surface" style={{ padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 13.5 }}>{tk.subject}</strong>
                  <span className={`parry-badge ${tk.status === 'resolved' ? 'parry-badge-active' : 'parry-badge-accent'}`}>
                    {tk.status}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                  {tk.platform} · {tk.category} · v{tk.appVersion || '0.1.0'}
                </div>
                {tk.adminNote && (
                  <div style={{ fontSize: 12.5, padding: '8px 10px', borderRadius: 8, backgroundColor: 'var(--s-low)', color: 'var(--ink)' }}>
                    Team reply: {tk.adminNote}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
