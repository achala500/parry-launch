import React, { useEffect, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  IconClose,
  IconDownload,
  IconExternal,
  IconTrash,
  IconUser,
  createUserWithEmailAndPassword,
  deleteDoc,
  deleteUser,
  doc,
  getDoc,
  getFirebaseAuth,
  getFirebaseDb,
  googleProvider,
  purgeUserTelemetry,
  sendEmailVerification,
  setDoc,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type AccentPreset,
  type Locale,
  type PlanTier,
  type SessionDifficulty,
  type SyncQueueState,
  type ThemeMode,
  type TranslationKey,
  type User,
} from '@parry/shared';
import { isNativeShell, listenBrowserAuthCallback, startBrowserAuthFlow } from '../bridge';

interface AccountPanelProps {
  open: boolean;
  user: User | null;
  plan: PlanTier;
  theme: ThemeMode;
  accent: AccentPreset;
  locale: Locale;
  defaultDifficulty: SessionDifficulty;
  syncEnabled: boolean;
  syncState: SyncQueueState;
  analyticsConsent: boolean;
  t: (key: TranslationKey) => string;
  onClose: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeDefaultDifficulty: (d: SessionDifficulty) => void;
  onToggleSync: (next: boolean) => void;
  onToggleAnalytics: (next: boolean) => void;
  onExportJson: () => void;
  onContinueLocally: () => void;
}

export function AccountPanel({
  open,
  user,
  plan,
  theme,
  accent,
  locale,
  defaultDifficulty,
  syncEnabled,
  syncState,
  analyticsConsent,
  t,
  onClose,
  onChangeTheme,
  onChangeDefaultDifficulty,
  onToggleSync,
  onToggleAnalytics,
  onExportJson,
  onContinueLocally,
}: AccountPanelProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [waitingBrowser, setWaitingBrowser] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Full profile customization state
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState<string | null>(null);

  // Interactive Canvas Avatar Crop Studio (zoom + pan X/Y)
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Listen for parry://auth-callback from native loopback/deep-link
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    void listenBrowserAuthCallback(async (payload) => {
      if (!payload.idToken) return;
      setBusy(true);
      setWaitingBrowser(false);
      setStatusMsg(null);
      try {
        const cred = GoogleAuthProvider.credential(payload.idToken);
        await signInWithCredential(getFirebaseAuth(), cred);
        onClose();
      } catch (err) {
        setStatusMsg(err instanceof Error ? err.message : 'Browser sign-in could not be completed.');
      } finally {
        setBusy(false);
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [onClose]);

  // Load user customization profile when opened
  useEffect(() => {
    if (!open || !user) return;
    setDisplayName(user.displayName || '');
    setPhotoURL(user.photoURL || null);
    void getDoc(doc(getFirebaseDb(), 'users', user.uid))
      .then((snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (typeof data.displayName === 'string') setDisplayName(data.displayName);
        if (typeof data.handle === 'string') setHandle(data.handle);
        if (typeof data.bio === 'string') setBio(data.bio);
        if (typeof data.photoURL === 'string') setPhotoURL(data.photoURL);
      })
      .catch(() => {});
  }, [open, user]);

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

  const handleBrowserGoogleAuth = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      if (isNativeShell()) {
        const started = await startBrowserAuthFlow('https://parry-focus.web.app');
        if (started) {
          setWaitingBrowser(true);
          setStatusMsg('Waiting for Google sign-in in your default browser...');
          return;
        }
      }
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Google sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const cleanHandle = handle.trim().replace(/^@+/, '').replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 28);
      await setDoc(
        doc(getFirebaseDb(), 'users', user.uid),
        {
          email: user.email,
          displayName: displayName.trim() || user.email?.split('@')[0] || 'Member',
          handle: cleanHandle,
          bio: bio.trim().slice(0, 140),
          theme,
          accent,
          locale,
          defaultDifficulty,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
      if (displayName.trim()) {
        await updateProfile(user, { displayName: displayName.trim() }).catch(() => {});
      }
      setHandle(cleanHandle);
      setStatusMsg('Account preferences saved.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setBusy(false);
    }
  };

  const handleAvatarFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCropSrc(String(reader.result || ''));
      setZoom(1);
      setPanX(0);
      setPanY(0);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAvatar = async () => {
    if (!user || !cropSrc || !canvasRef.current || !imgRef.current) return;
    setBusy(true);
    try {
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;
      const size = 200;
      canvasRef.current.width = size;
      canvasRef.current.height = size;
      const img = imgRef.current;
      const minSide = Math.min(img.naturalWidth, img.naturalHeight);
      const cropSide = minSide / zoom;
      const maxOffsetX = Math.max(0, (img.naturalWidth - cropSide) / 2);
      const maxOffsetY = Math.max(0, (img.naturalHeight - cropSide) / 2);
      const sx = (img.naturalWidth - cropSide) / 2 + (panX / 100) * maxOffsetX;
      const sy = (img.naturalHeight - cropSide) / 2 + (panY / 100) * maxOffsetY;
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, size, size);
      ctx.restore();
      const dataUrl = canvasRef.current.toDataURL('image/webp', 0.82);
      await setDoc(
        doc(getFirebaseDb(), 'users', user.uid),
        { photoURL: dataUrl, updatedAt: new Date().toISOString() },
        { merge: true },
      );
      setPhotoURL(dataUrl);
      setCropSrc(null);
      setStatusMsg('Profile photo updated.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Could not save photo.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOutAll = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await setDoc(
        doc(getFirebaseDb(), 'users', user.uid),
        { sessionVersion: Date.now(), updatedAt: new Date().toISOString() },
        { merge: true },
      );
      await signOut(auth);
      onClose();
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
      setStatusMsg(err instanceof Error ? err.message : 'Please sign in again before deleting your account.');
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
          maxWidth: 460,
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
          <div className="parry-surface-low" style={{ padding: 12, borderRadius: 10, fontSize: 12.5, color: 'var(--accent)' }}>
            {statusMsg}
          </div>
        )}

        {!user ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <button
              type="button"
              disabled={busy}
              className="parry-btn parry-btn-primary parry-btn-lg"
              data-track-id="desktop-browser-google-auth"
              onClick={() => void handleBrowserGoogleAuth()}
            >
              <IconExternal size={15} />
              {waitingBrowser ? 'Waiting for browser...' : 'Continue with Browser (Google)'}
            </button>

            <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--ink-2)' }}>
              Or sign in directly with email and password
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`parry-btn ${mode === 'signin' ? 'parry-btn-tonal' : ''}`}
                style={{ flex: 1 }}
                onClick={() => setMode('signin')}
              >
                {t('signIn')}
              </button>
              <button
                type="button"
                className={`parry-btn ${mode === 'signup' ? 'parry-btn-tonal' : ''}`}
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
              <button type="submit" disabled={busy} className="parry-btn parry-btn-lg">
                {mode === 'signin' ? t('signIn') : t('createAccount')}
              </button>
            </form>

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
            {/* Header Card */}
            <div className="parry-surface-low" style={{ padding: 16, borderRadius: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
              {photoURL ? (
                <img src={photoURL} alt="" style={{ width: 48, height: 48, borderRadius: 9999, objectFit: 'cover' }} />
              ) : (
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 9999,
                    backgroundColor: 'var(--accent-tonal)',
                    color: 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 600,
                  }}
                >
                  {(displayName || user.email || 'P').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {displayName || user.email}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-2)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {handle ? `@${handle} · ` : ''}{user.email}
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
              <button
                type="button"
                disabled={busy}
                className="parry-btn"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await sendEmailVerification(user);
                    setStatusMsg('Verification email sent.');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t('verifyEmail')}
              </button>
            )}

            {/* Profile Customization Form */}
            <form onSubmit={handleSaveProfile} className="parry-surface-low" style={{ padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>Profile customization</div>
              <input
                type="text"
                data-no-track="true"
                className="parry-input"
                placeholder="Display name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
              <input
                type="text"
                data-no-track="true"
                className="parry-input tabular"
                placeholder="@handle"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
              />
              <input
                type="text"
                data-no-track="true"
                className="parry-input"
                placeholder="Focus role or short bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <select
                  data-no-track="true"
                  className="parry-select"
                  value={theme}
                  onChange={(e) => onChangeTheme(e.target.value as ThemeMode)}
                >
                  <option value="dark">Obsidian Dark</option>
                  <option value="light">Alabaster Light</option>
                  <option value="system">System</option>
                </select>
                <select
                  data-no-track="true"
                  className="parry-select"
                  value={defaultDifficulty}
                  onChange={(e) => onChangeDefaultDifficulty(e.target.value as SessionDifficulty)}
                >
                  <option value="standard">Default: Standard</option>
                  <option value="timeout">Default: Timeout</option>
                  <option value="deep_focus">Default: Deep Focus</option>
                </select>
              </div>

              <button type="submit" disabled={busy} className="parry-btn parry-btn-tonal">
                Save profile
              </button>
            </form>

            {/* Interactive Canvas Avatar Crop Studio */}
            <div className="parry-surface-low" style={{ padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>{t('avatarStudioTitle')}</div>
              <input type="file" accept="image/*" onChange={handleAvatarFile} />
              {cropSrc && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ width: 120, height: 120, borderRadius: 9999, overflow: 'hidden', margin: '0 auto', border: '1px solid var(--hairline-strong)' }}>
                    <img
                      ref={imgRef}
                      src={cropSrc}
                      alt="Crop preview"
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        transform: `scale(${zoom}) translate(${-panX * 0.25}%, ${-panY * 0.25}%)`,
                      }}
                    />
                  </div>
                  <label style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                    Zoom
                    <input type="range" min={1} max={2.5} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} style={{ width: '100%' }} />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                      Pan X
                      <input type="range" min={-100} max={100} value={panX} onChange={(e) => setPanX(Number(e.target.value))} style={{ width: '100%' }} />
                    </label>
                    <label style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                      Pan Y
                      <input type="range" min={-100} max={100} value={panY} onChange={(e) => setPanY(Number(e.target.value))} style={{ width: '100%' }} />
                    </label>
                  </div>
                  <button type="button" disabled={busy} className="parry-btn parry-btn-primary" onClick={() => void handleSaveAvatar()}>
                    {t('saveAvatar')}
                  </button>
                </div>
              )}
              <canvas ref={canvasRef} style={{ display: 'none' }} />
            </div>

            {/* Sync & Privacy Switches */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 500 }}>{t('cloudSync')}</div>
                <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                  {syncState.pendingCount === 0 ? t('syncedZeroPending') : `${syncState.pendingCount} ${t('pendingUpdates')}`}
                </div>
              </div>
              <button type="button" role="switch" aria-checked={syncEnabled} data-checked={syncEnabled} className="parry-switch" onClick={() => onToggleSync(!syncEnabled)}>
                <span className="parry-switch-thumb" />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 13.5, fontWeight: 500 }}>Allow interaction diagnostics</div>
              <button type="button" role="switch" aria-checked={analyticsConsent} data-checked={analyticsConsent} className="parry-switch" onClick={() => onToggleAnalytics(!analyticsConsent)}>
                <span className="parry-switch-thumb" />
              </button>
            </div>

            {/* Sovereignty Controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 10, borderTop: '1px solid var(--hairline)' }}>
              <button type="button" className="parry-btn" onClick={onExportJson}>
                <IconDownload size={15} />
                Export my data (JSON)
              </button>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button type="button" className="parry-btn" onClick={async () => { await signOut(auth); onClose(); }}>
                  {t('signOut')}
                </button>
                <button type="button" className="parry-btn" disabled={busy} onClick={() => void handleSignOutAll()}>
                  Sign out all
                </button>
              </div>

              {!confirmDelete ? (
                <button type="button" className="parry-btn parry-btn-danger" onClick={() => setConfirmDelete(true)}>
                  <IconTrash size={15} />
                  {t('deleteAccount')}
                </button>
              ) : (
                <div className="parry-surface-low" style={{ padding: 12, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ fontSize: 12.5, color: 'var(--status-danger)' }}>{t('deleteAccountConfirm')}</div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" disabled={busy} className="parry-btn parry-btn-danger" style={{ flex: 1 }} onClick={() => void handleDeleteAccount()}>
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
