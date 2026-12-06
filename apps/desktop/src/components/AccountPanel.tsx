import React, { useState } from 'react';
import {
  IconClose,
  IconDownload,
  IconTrash,
  IconUser,
  createUserWithEmailAndPassword,
  deleteDoc,
  deleteUser,
  doc,
  getFirebaseAuth,
  getFirebaseDb,
  googleProvider,
  purgeUserTelemetry,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type PlanTier,
  type SyncQueueState,
  type TranslationKey,
  type User,
} from '@parry/shared';

interface AccountPanelProps {
  open: boolean;
  user: User | null;
  plan: PlanTier;
  syncEnabled: boolean;
  syncState: SyncQueueState;
  analyticsConsent: boolean;
  t: (key: TranslationKey) => string;
  onClose: () => void;
  onToggleSync: (next: boolean) => void;
  onToggleAnalytics: (next: boolean) => void;
  onExportJson: () => void;
  onContinueLocally: () => void;
}

export function AccountPanel({
  open,
  user,
  plan,
  syncEnabled,
  syncState,
  analyticsConsent,
  t,
  onClose,
  onToggleSync,
  onToggleAnalytics,
  onExportJson,
  onContinueLocally,
}: AccountPanelProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!open) return null;

  const auth = getFirebaseAuth();

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      }
      setEmail('');
      setPassword('');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await sendEmailVerification(user);
      setStatusMsg('Verification email sent.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Verification request failed');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await purgeUserTelemetry(user.uid);
      await deleteDoc(doc(getFirebaseDb(), 'users', user.uid));
      await deleteUser(user);
      setConfirmDelete(false);
      onClose();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Re-authenticate to delete account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 85,
        backgroundColor: 'rgba(9, 10, 13, 0.72)',
        display: 'flex',
        justifyContent: 'flex-end',
      }}
      onClick={onClose}
    >
      <aside
        className="parry-surface parry-enter"
        style={{
          width: '100%',
          maxWidth: 420,
          height: '100%',
          borderRadius: 0,
          borderRight: 'none',
          borderTop: 'none',
          borderBottom: 'none',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600, fontSize: 16 }}>
            <IconUser size={18} />
            <span>{t('accountHub')}</span>
          </div>
          <button
            type="button"
            className="parry-btn parry-btn-ghost"
            style={{ width: 34, height: 34, padding: 0 }}
            onClick={onClose}
            aria-label="Close"
          >
            <IconClose size={16} />
          </button>
        </div>

        {statusMsg && (
          <div className="parry-surface-low" style={{ padding: 12, borderRadius: 10, fontSize: 12.5, color: 'var(--status-warn)' }}>
            {statusMsg}
          </div>
        )}

        {!user ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`parry-btn ${mode === 'signin' ? 'parry-btn-primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setMode('signin')}
              >
                {t('signIn')}
              </button>
              <button
                type="button"
                className={`parry-btn ${mode === 'signup' ? 'parry-btn-primary' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setMode('signup')}
              >
                {t('createAccount')}
              </button>
            </div>

            <form onSubmit={handleEmailAuth} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                type="password"
                required
                minLength={6}
                data-no-track="true"
                className="parry-input"
                placeholder={t('passwordLabel')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="submit" disabled={busy} className="parry-btn parry-btn-primary parry-btn-lg">
                {mode === 'signin' ? t('signIn') : t('createAccount')}
              </button>
            </form>

            <button type="button" disabled={busy} className="parry-btn parry-btn-lg" onClick={() => void handleGoogle()}>
              {t('continueWithGoogle')}
            </button>

            <button
              type="button"
              className="parry-btn parry-btn-ghost"
              onClick={() => {
                onContinueLocally();
                onClose();
              }}
            >
              {t('continueLocally')}
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="parry-surface-low" style={{ padding: 16, borderRadius: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt=""
                  style={{ width: 44, height: 44, borderRadius: 9999, objectFit: 'cover' }}
                />
              ) : (
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 9999,
                    backgroundColor: 'var(--accent-tonal)',
                    color: 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 600,
                  }}
                >
                  {(user.displayName || user.email || 'P').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user.displayName || user.email}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-2)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {user.email}
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                  <span className={`parry-badge ${user.emailVerified ? 'parry-badge-active' : 'parry-badge-warn'}`}>
                    {user.emailVerified ? t('verified') : t('unverified')}
                  </span>
                  <span className="parry-badge parry-badge-accent">{plan}</span>
                </div>
              </div>
            </div>

            {!user.emailVerified && (
              <button type="button" disabled={busy} className="parry-btn" onClick={() => void handleVerify()}>
                {t('verifyEmail')}
              </button>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 500 }}>{t('cloudSync')}</div>
                <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                  {syncState.pendingCount === 0
                    ? t('syncedZeroPending')
                    : `${syncState.pendingCount} ${t('pendingUpdates')}`}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={syncEnabled}
                data-checked={syncEnabled}
                className="parry-switch"
                onClick={() => onToggleSync(!syncEnabled)}
              >
                <span className="parry-switch-thumb" />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 13.5, fontWeight: 500 }}>{t('privacyDiagnostics')}</div>
              <button
                type="button"
                role="switch"
                aria-checked={analyticsConsent}
                data-checked={analyticsConsent}
                className="parry-switch"
                onClick={() => onToggleAnalytics(!analyticsConsent)}
              >
                <span className="parry-switch-thumb" />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 10, borderTop: '1px solid var(--hairline)' }}>
              <button type="button" className="parry-btn" onClick={onExportJson}>
                <IconDownload size={15} />
                {t('exportJson')}
              </button>
              <button
                type="button"
                className="parry-btn"
                onClick={async () => {
                  await signOut(auth);
                  onClose();
                }}
              >
                {t('signOut')}
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  className="parry-btn parry-btn-danger"
                  onClick={() => setConfirmDelete(true)}
                >
                  <IconTrash size={15} />
                  {t('deleteAccount')}
                </button>
              ) : (
                <div className="parry-surface-low" style={{ padding: 12, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 12.5, color: 'var(--status-danger)' }}>
                    {t('deleteAccountConfirm')}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      disabled={busy}
                      className="parry-btn parry-btn-danger"
                      style={{ flex: 1 }}
                      onClick={() => void handleDeleteAccount()}
                    >
                      {t('deleteAccount')}
                    </button>
                    <button type="button" className="parry-btn" onClick={() => setConfirmDelete(false)}>
                      {t('previousStep')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
