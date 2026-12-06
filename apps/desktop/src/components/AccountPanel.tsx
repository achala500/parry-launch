import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  IconClose,
  IconDownload,
  IconExternal,
  IconTrash,
  IconUser,
  TOS_VERSION,
  createUserWithEmailAndPassword,
  deleteDoc,
  deleteUser,
  doc,
  ensureUserProfile,
  getDoc,
  getFirebaseAuth,
  getFirebaseDb,
  googleProvider,
  googleSwitchAccountProvider,
  mapFirebaseError,
  purgeUserTelemetry,
  sendEmailVerification,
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
  type TranslateFn,
  type User,
} from '@parry/shared';
import { isNativeShell, listenBrowserAuthCallback, startBrowserAuthFlow } from '../bridge';
import { createDesktopExtraTranslator } from '../desktopI18n';
import { recordDesktopError } from '../stats';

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
  t: TranslateFn;
  onClose: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeDefaultDifficulty: (d: SessionDifficulty) => void;
  onToggleSync: (next: boolean) => void;
  onToggleAnalytics: (next: boolean) => void;
  onExportJson: () => void;
  onContinueLocally: () => void;
  onProfileUpdated?: (patch: { displayName?: string; photoURL?: string | null }) => void;
}

function getPlanLabel(plan: PlanTier, t: TranslateFn): string {
  switch (plan) {
    case 'pro_monthly':
      return t('planProMonthly');
    case 'pro_yearly':
      return t('planProYearly');
    case 'lifetime_vip':
      return t('planLifetime');
    default:
      return t('planFree');
  }
}

function localTosExtras(): { tosAcceptedVersion?: string; tosAcceptedAt?: string } {
  try {
    const ver = localStorage.getItem('parry_tos_version');
    const at = localStorage.getItem('parry_tos_accepted_at');
    if (ver === TOS_VERSION) {
      return {
        tosAcceptedVersion: ver,
        ...(at ? { tosAcceptedAt: at } : {}),
      };
    }
  } catch {
    // ignore
  }
  return {};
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
  onProfileUpdated,
}: AccountPanelProps) {
  const dx = useMemo(() => createDesktopExtraTranslator(locale), [locale]);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [waitingBrowser, setWaitingBrowser] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'info' | 'danger'>('info');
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

  const showError = (err: unknown, source: string) => {
    const rawCode =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (rawCode.toLowerCase() === 'auth/requires-recent-login') {
      setStatusTone('danger');
      setStatusMsg(dx('reauthRequired'));
      recordDesktopError(source, 'auth/requires-recent-login');
      return;
    }
    const mapped = mapFirebaseError(err, t);
    setStatusTone('danger');
    setStatusMsg(mapped.message);
    recordDesktopError(source, mapped.code);
  };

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
        const result = await signInWithCredential(getFirebaseAuth(), cred);
        const ensureRes = await ensureUserProfile(getFirebaseDb(), result.user, {
          theme,
          accent,
          locale,
          defaultDifficulty,
          ...localTosExtras(),
        });
        if (!ensureRes.ok && ensureRes.permissionDenied) {
          setStatusTone('danger');
          setStatusMsg(mapFirebaseError(ensureRes.error, t).message);
        }
        onClose();
      } catch (err) {
        const mapped = mapFirebaseError(err, t);
        setStatusTone('danger');
        setStatusMsg(mapped.message);
        recordDesktopError('auth-browser', mapped.code);
      } finally {
        setBusy(false);
      }
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, [accent, defaultDifficulty, locale, onClose, t, theme]);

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
  const db = getFirebaseDb();

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg(null);
    try {
      const cred =
        mode === 'signin'
          ? await signInWithEmailAndPassword(auth, email.trim(), password)
          : await createUserWithEmailAndPassword(auth, email.trim(), password);
      const res = await ensureUserProfile(db, cred.user, {
        theme,
        accent,
        locale,
        defaultDifficulty,
        ...localTosExtras(),
      });
      if (!res.ok && res.permissionDenied) {
        setStatusTone('danger');
        setStatusMsg(mapFirebaseError(res.error, t).message);
      }
      setEmail('');
      setPassword('');
    } catch (err) {
      showError(err, 'auth-email');
    } finally {
      setBusy(false);
    }
  };

  const handleBrowserGoogleAuth = async (switchAccount = false) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      if (isNativeShell()) {
        const started = await startBrowserAuthFlow('https://parry-focus.web.app');
        if (started) {
          setWaitingBrowser(true);
          setStatusTone('info');
          setStatusMsg(dx('waitingBrowser'));
          return;
        }
      }
      const cred = await signInWithPopup(
        auth,
        switchAccount ? googleSwitchAccountProvider : googleProvider,
      );
      const res = await ensureUserProfile(db, cred.user, {
        theme,
        accent,
        locale,
        defaultDifficulty,
        ...localTosExtras(),
      });
      if (!res.ok && res.permissionDenied) {
        setStatusTone('danger');
        setStatusMsg(mapFirebaseError(res.error, t).message);
      }
    } catch (err) {
      showError(err, 'auth-google');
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
      const cleanHandle = handle
        .trim()
        .replace(/^@+/, '')
        .replace(/[^a-zA-Z0-9_.-]/g, '')
        .slice(0, 28);
      const nextDisplayName =
        displayName.trim() || user.email?.split('@')[0] || dx('memberFallback');

      const res = await ensureUserProfile(db, user, {
        displayName: nextDisplayName,
        handle: cleanHandle,
        bio: bio.trim().slice(0, 140),
        theme,
        accent,
        locale,
        defaultDifficulty,
      });

      if (!res.ok) {
        showError(res.error, 'profile-save');
        return;
      }

      if (displayName.trim()) {
        await updateProfile(user, { displayName: displayName.trim() }).catch(() => {});
      }
      setHandle(cleanHandle);
      onProfileUpdated?.({ displayName: nextDisplayName });
      setStatusTone('info');
      setStatusMsg(dx('profileSaved'));
    } catch (err) {
      showError(err, 'profile-save');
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
    setStatusMsg(null);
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

      const res = await ensureUserProfile(db, user, { photoURL: dataUrl });
      if (!res.ok) {
        showError(res.error, 'avatar-save');
        return;
      }

      setPhotoURL(dataUrl);
      setCropSrc(null);
      onProfileUpdated?.({ photoURL: dataUrl });
      setStatusTone('info');
      setStatusMsg(dx('avatarSaved'));
    } catch (err) {
      showError(err, 'avatar-save');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOutAll = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await ensureUserProfile(db, user, { sessionVersion: Date.now() });
      await signOut(auth);
      onClose();
    } catch (err) {
      showError(err, 'signout-all');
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
      await deleteDoc(doc(db, 'users', user.uid)).catch(() => {});
      await deleteUser(user);
      setConfirmDelete(false);
      onClose();
    } catch (err) {
      showError(err, 'delete-account');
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
            aria-label={t('closeLabel')}
          >
            <IconClose size={16} />
          </button>
        </div>

        {statusMsg && (
          <div
            className="parry-surface-low"
            style={{
              padding: 12,
              borderRadius: 10,
              fontSize: 12.5,
              lineHeight: 1.5,
              color: statusTone === 'danger' ? 'var(--status-danger)' : 'var(--accent-text)',
              borderColor:
                statusTone === 'danger' ? 'var(--status-danger)' : 'var(--accent-border)',
            }}
          >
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
              onClick={() => void handleBrowserGoogleAuth(false)}
            >
              <IconExternal size={15} />
              {waitingBrowser ? dx('waitingBrowser') : t('continueWithGoogle')}
            </button>

            <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--ink-2)' }}>
              {dx('orEmailPassword')}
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
            <div
              className="parry-surface-low"
              style={{ padding: 16, borderRadius: 14, display: 'flex', alignItems: 'center', gap: 12 }}
            >
              {photoURL ? (
                <img
                  src={photoURL}
                  alt=""
                  style={{ width: 48, height: 48, borderRadius: 9999, objectFit: 'cover' }}
                />
              ) : (
                <div
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 9999,
                    backgroundColor: 'var(--accent-tonal)',
                    color: 'var(--accent-text)',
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
                  {handle ? `@${handle} · ` : ''}
                  {user.email}
                </div>
                <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                  <span className={`parry-badge ${user.emailVerified ? 'parry-badge-active' : 'parry-badge-warn'}`}>
                    {user.emailVerified ? t('verified') : t('unverified')}
                  </span>
                  <span className="parry-badge parry-badge-accent">{getPlanLabel(plan, t)}</span>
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
                  setStatusMsg(null);
                  try {
                    await sendEmailVerification(user);
                    setStatusTone('info');
                    setStatusMsg(dx('verificationSent'));
                  } catch (err) {
                    showError(err, 'verify-email');
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {t('verifyEmail')}
              </button>
            )}

            {/* Profile Customization Form */}
            <form
              onSubmit={handleSaveProfile}
              className="parry-surface-low"
              style={{ padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>{dx('profileSection')}</div>
              <input
                type="text"
                data-no-track="true"
                className="parry-input"
                placeholder={dx('displayNamePlaceholder')}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
              <input
                type="text"
                data-no-track="true"
                className="parry-input tabular"
                placeholder={dx('handlePlaceholder')}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
              />
              <input
                type="text"
                data-no-track="true"
                className="parry-input"
                placeholder={dx('bioPlaceholder')}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <select
                  data-no-track="true"
                  className="parry-select"
                  aria-label={t('appearanceTitle')}
                  value={theme}
                  onChange={(e) => onChangeTheme(e.target.value as ThemeMode)}
                >
                  <option value="dark">{t('themeDark')}</option>
                  <option value="light">{t('themeLight')}</option>
                  <option value="system">{dx('themeSystem')}</option>
                </select>
                <select
                  data-no-track="true"
                  className="parry-select"
                  aria-label={t('difficultyLabel')}
                  value={defaultDifficulty}
                  onChange={(e) => onChangeDefaultDifficulty(e.target.value as SessionDifficulty)}
                >
                  <option value="standard">{t('difficultyStandard')}</option>
                  <option value="timeout">{t('difficultyTimeout')}</option>
                  <option value="deep_focus">{t('difficultyDeepFocus')}</option>
                </select>
              </div>

              <button type="submit" disabled={busy} className="parry-btn parry-btn-tonal">
                {dx('saveProfile')}
              </button>
            </form>

            {/* Interactive Canvas Avatar Crop Studio */}
            <div
              className="parry-surface-low"
              style={{ padding: 14, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>{t('avatarStudioTitle')}</div>
              <input
                type="file"
                accept="image/*"
                aria-label={t('uploadAvatar')}
                onChange={handleAvatarFile}
              />
              {cropSrc && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div
                    style={{
                      width: 120,
                      height: 120,
                      borderRadius: 9999,
                      overflow: 'hidden',
                      margin: '0 auto',
                      border: '1px solid var(--hairline-strong)',
                    }}
                  >
                    <img
                      ref={imgRef}
                      src={cropSrc}
                      alt={t('avatarStudioTitle')}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        transform: `scale(${zoom}) translate(${-panX * 0.25}%, ${-panY * 0.25}%)`,
                      }}
                    />
                  </div>
                  <label style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                    {dx('zoomLabel')}
                    <input
                      type="range"
                      min={1}
                      max={2.5}
                      step={0.05}
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      style={{ width: '100%' }}
                    />
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <label style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                      {dx('panXLabel')}
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={panX}
                        onChange={(e) => setPanX(Number(e.target.value))}
                        style={{ width: '100%' }}
                      />
                    </label>
                    <label style={{ fontSize: 11.5, color: 'var(--ink-2)' }}>
                      {dx('panYLabel')}
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={panY}
                        onChange={(e) => setPanY(Number(e.target.value))}
                        style={{ width: '100%' }}
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    className="parry-btn parry-btn-primary"
                    onClick={() => void handleSaveAvatar()}
                  >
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
                  {syncState.pendingCount === 0
                    ? t('syncedZeroPending')
                    : `${syncState.pendingCount} ${t('pendingUpdates')}`}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={syncEnabled}
                aria-label={t('cloudSync')}
                data-checked={syncEnabled}
                className="parry-switch"
                onClick={() => onToggleSync(!syncEnabled)}
              >
                <span className="parry-switch-thumb" />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ fontSize: 13.5, fontWeight: 500 }}>{t('privacyDiagnostics')}</div>
              <button
                type="button"
                role="switch"
                aria-checked={analyticsConsent}
                aria-label={t('privacyDiagnostics')}
                data-checked={analyticsConsent}
                className="parry-switch"
                onClick={() => onToggleAnalytics(!analyticsConsent)}
              >
                <span className="parry-switch-thumb" />
              </button>
            </div>

            {/* Sovereignty Controls */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                paddingTop: 10,
                borderTop: '1px solid var(--hairline)',
              }}
            >
              <button type="button" className="parry-btn" onClick={onExportJson}>
                <IconDownload size={15} />
                {t('exportJson')}
              </button>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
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
                <button
                  type="button"
                  className="parry-btn"
                  disabled={busy}
                  onClick={() => void handleSignOutAll()}
                >
                  {dx('signOutAll')}
                </button>
              </div>
              <button
                type="button"
                className="parry-btn parry-btn-ghost"
                disabled={busy}
                onClick={() => void handleBrowserGoogleAuth(true)}
              >
                {t('switchAccount')}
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
                <div
                  className="parry-surface-low"
                  style={{ padding: 12, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8 }}
                >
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
                    <button
                      type="button"
                      className="parry-btn"
                      onClick={() => setConfirmDelete(false)}
                    >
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
