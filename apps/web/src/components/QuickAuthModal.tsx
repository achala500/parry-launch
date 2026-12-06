import type React from 'react';
import { useEffect, useState } from 'react';
import {
  IconAlertCircle,
  IconClose,
  IconLogIn,
  IconShield,
  ParryMark,
  createUserWithEmailAndPassword,
  ensureUserProfile,
  getFirebaseAuth,
  getFirebaseDb,
  googleProvider,
  mapFirebaseError,
  signInWithEmailAndPassword,
  signInWithPopup,
  type TranslateFn,
  type User,
} from '@parry/shared';

export interface QuickAuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (user: User) => void;
  t: TranslateFn;
  allowSignups?: boolean;
}

export function QuickAuthModal({
  open,
  onClose,
  onSuccess,
  t,
  allowSignups = true,
}: QuickAuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, busy, onClose]);

  useEffect(() => {
    if (!allowSignups && mode === 'signup') {
      setMode('signin');
    }
  }, [allowSignups, mode]);

  if (!open) return null;

  const auth = getFirebaseAuth();
  const db = getFirebaseDb();

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserProfile(db, cred.user);
      onSuccess?.(cred.user);
      onClose();
    } catch (err) {
      setError(mapFirebaseError(err, t).message);
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (mode === 'signup' && !allowSignups) {
      setError(t('errAuthDisabled'));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const cred =
        mode === 'signin'
          ? await signInWithEmailAndPassword(auth, email.trim(), password)
          : await createUserWithEmailAndPassword(auth, email.trim(), password);
      await ensureUserProfile(db, cred.user);
      setEmail('');
      setPassword('');
      onSuccess?.(cred.user);
      onClose();
    } catch (err) {
      setError(mapFirebaseError(err, t).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="presentation"
      data-no-track="true"
      onClick={() => {
        if (!busy) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        backgroundColor: 'rgba(9, 10, 13, 0.78)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('signInModalTitle')}
        className="parry-surface parry-enter"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 440,
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: 26,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          boxShadow: '0 28px 68px rgba(0, 0, 0, 0.5)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <ParryMark size={28} />
            <div>
              <h2 className="display-tight" style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--ink)' }}>
                {t('signInModalTitle')}
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.45 }}>
                {t('signInModalSub')}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            aria-label={t('closeLabel')}
            disabled={busy}
            onClick={onClose}
            style={{ width: 34, height: 34, padding: 0, flexShrink: 0 }}
          >
            <IconClose size={16} />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="parry-surface-low"
            style={{
              padding: '12px 14px',
              borderRadius: 12,
              borderColor: 'var(--status-danger)',
              backgroundColor: 'var(--status-danger-tonal)',
              color: 'var(--status-danger)',
              fontSize: 13,
              lineHeight: 1.5,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 9,
            }}
          >
            <span style={{ flexShrink: 0, marginTop: 1, display: 'flex' }}>
              <IconAlertCircle size={16} />
            </span>
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          className="parry-btn parry-btn-primary parry-btn-lg"
          data-track-id="quick-auth-google"
          onClick={() => void handleGoogleSignIn()}
          style={{ width: '100%' }}
        >
          <IconShield size={16} />
          <span>{t('continueWithGoogle')}</span>
        </button>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: 'var(--ink-2)',
            fontSize: 12,
          }}
        >
          <span style={{ flex: 1, height: 1, backgroundColor: 'var(--hairline)' }} />
          <span>{t('emailLabel')}</span>
          <span style={{ flex: 1, height: 1, backgroundColor: 'var(--hairline)' }} />
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`parry-btn ${mode === 'signin' ? 'parry-btn-tonal' : ''}`}
            style={{ flex: 1, height: 36 }}
            aria-pressed={mode === 'signin'}
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
          >
            {t('signIn')}
          </button>
          <button
            type="button"
            className={`parry-btn ${mode === 'signup' ? 'parry-btn-tonal' : ''}`}
            style={{ flex: 1, height: 36 }}
            disabled={!allowSignups}
            aria-pressed={mode === 'signup'}
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
          >
            {t('createAccount')}
          </button>
        </div>

        {!allowSignups && (
          <div style={{ fontSize: 12.5, color: 'var(--ink-2)', lineHeight: 1.45 }}>
            {t('errAuthDisabled')}
          </div>
        )}

        <form onSubmit={handleEmailSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            type="email"
            required
            autoComplete="email"
            data-no-track="true"
            className="parry-input"
            placeholder={t('emailLabel')}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            data-no-track="true"
            className="parry-input"
            placeholder={t('passwordLabel')}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="submit"
            disabled={busy || (mode === 'signup' && !allowSignups)}
            className="parry-btn parry-btn-lg"
            data-track-id="quick-auth-submit"
            style={{
              width: '100%',
              backgroundColor: 'var(--s-high)',
              borderColor: 'var(--hairline-strong)',
            }}
          >
            <IconLogIn size={16} />
            <span>{mode === 'signin' ? t('signIn') : t('createAccount')}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
