import React, { useState } from 'react';
import {
  addDoc,
  collection,
  getFirebaseDb,
  type FeedbackTicket,
  type TranslationKey,
  type User,
} from '@parry/shared';

interface SupportPageProps {
  user: User | null;
  t: (key: TranslationKey) => string;
}

export function SupportPage({ user, t }: SupportPageProps) {
  const [email, setEmail] = useState(user?.email ?? '');
  const [category, setCategory] = useState<FeedbackTicket['category']>('support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const ticket: FeedbackTicket = {
        uid: user?.uid ?? null,
        email: email.trim(),
        category,
        subject: subject.trim(),
        message: message.trim(),
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      await addDoc(collection(getFirebaseDb(), 'feedback'), ticket);
      setSubmitted(true);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send message right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="parry-surface parry-enter" style={{ maxWidth: 620, margin: '0 auto', padding: 32, display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div>
        <h1 className="display-tight" style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>{t('supportTitle')}</h1>
        <p style={{ margin: '6px 0 0', color: 'var(--ink-2)', fontSize: 14 }}>{t('supportSubtitle')}</p>
      </div>

      {submitted && (
        <div className="parry-surface-low" style={{ padding: 14, borderRadius: 12, color: 'var(--status-active)', fontSize: 13.5 }}>
          {t('ticketSubmitted')}
        </div>
      )}
      {error && <div style={{ fontSize: 13, color: 'var(--status-danger)' }}>{error}</div>}

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 12 }}>
          <input type="email" required data-no-track="true" className="parry-input" placeholder={t('emailLabel')} value={email} onChange={(e) => setEmail(e.target.value)} />
          <select data-no-track="true" className="parry-select" value={category} onChange={(e) => setCategory(e.target.value as FeedbackTicket['category'])}>
            <option value="support">Support</option>
            <option value="bug">Bug report</option>
            <option value="billing">Billing</option>
            <option value="enterprise">Team</option>
          </select>
        </div>

        <input type="text" required data-no-track="true" className="parry-input" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <textarea required data-no-track="true" className="parry-textarea" placeholder="How can we help?" value={message} onChange={(e) => setMessage(e.target.value)} style={{ minHeight: 120 }} />

        <button type="submit" disabled={busy} className="parry-btn parry-btn-primary parry-btn-lg" data-track-id="support-submit">
          {t('submitTicket')}
        </button>
      </form>
    </div>
  );
}
