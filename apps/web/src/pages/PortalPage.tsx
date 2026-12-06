import React, { useEffect, useRef, useState } from 'react';
import {
  IconDownload,
  IconTrash,
  IconUser,
  LanguageSwitcher,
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
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type AccentPreset,
  type Locale,
  type PlanTier,
  type SessionDifficulty,
  type ThemeMode,
  type TranslationKey,
  type User,
} from '@parry/shared';

interface PortalPageProps {
  user: User | null;
  plan: PlanTier;
  theme: ThemeMode;
  accent: AccentPreset;
  locale: Locale;
  analyticsConsent: boolean;
  allowSignups?: boolean;
  telemetrySummary: unknown;
  t: (key: TranslationKey) => string;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeAccent: (accent: AccentPreset) => void;
  onChangeLocale: (locale: Locale) => void;
  onToggleAnalytics: (next: boolean) => void;
}

export function PortalPage({
  user,
  plan,
  theme,
  accent,
  locale,
  analyticsConsent,
  allowSignups = true,
  telemetrySummary,
  t,
  onChangeTheme,
  onChangeAccent,
  onChangeLocale,
  onToggleAnalytics,
}: PortalPageProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Live-synced account customization fields
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState<string | null>(null);
  const [defaultDifficulty, setDefaultDifficulty] = useState<SessionDifficulty>('timeout');
  const [launchAtStartup, setLaunchAtStartup] = useState(false);
  const [globalHotkey, setGlobalHotkey] = useState('Ctrl+Shift+P');

  // Avatar Crop Studio (zoom + pan X/Y)
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const auth = getFirebaseAuth();

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName || '');
    setPhotoURL(user.photoURL || null);
    void getDoc(doc(getFirebaseDb(), 'users', user.uid))
      .then((snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        if (typeof d.displayName === 'string') setDisplayName(d.displayName);
        if (typeof d.handle === 'string') setHandle(d.handle);
        if (typeof d.bio === 'string') setBio(d.bio);
        if (typeof d.photoURL === 'string') setPhotoURL(d.photoURL);
        if (d.defaultDifficulty) setDefaultDifficulty(d.defaultDifficulty as SessionDifficulty);
        if (typeof d.launchAtStartup === 'boolean') setLaunchAtStartup(d.launchAtStartup);
        if (typeof d.globalHotkey === 'string') setGlobalHotkey(d.globalHotkey);
      })
      .catch(() => {});
  }, [user]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'signup' && !allowSignups) {
      setStatus('New sign-ups are temporarily paused. Please try again later.');
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else {
        await createUserWithEmailAndPassword(auth, email.trim(), password);
      }
      setEmail('');
      setPassword('');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setStatus(null);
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
          launchAtStartup,
          globalHotkey: globalHotkey.trim() || 'Ctrl+Shift+P',
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
      if (displayName.trim()) {
        await updateProfile(user, { displayName: displayName.trim() }).catch(() => {});
      }
      setHandle(cleanHandle);
      setStatus('Account customization saved and synced.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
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
      setStatus('Profile photo saved.');
      setCropSrc(null);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Could not save photo.');
    } finally {
      setBusy(false);
    }
  };

  const handleExport = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      uid: user?.uid ?? null,
      email: user?.email ?? null,
      displayName,
      handle,
      bio,
      plan,
      preferences: { theme, accent, locale, defaultDifficulty, launchAtStartup, globalHotkey },
      telemetrySummary,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parry-account-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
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
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await purgeUserTelemetry(user.uid);
      await deleteDoc(doc(getFirebaseDb(), 'users', user.uid));
      await deleteUser(user);
      setConfirmDelete(false);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Please sign in again before deleting your account.');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="parry-surface parry-enter" style={{ maxWidth: 440, margin: '20px auto', padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <IconUser size={18} />
          <h1 className="display-tight" style={{ margin: 0, fontSize: 22 }}>{t('navPortal')}</h1>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className={`parry-btn ${mode === 'signin' ? 'parry-btn-primary' : ''}`} style={{ flex: 1 }} onClick={() => setMode('signin')}>
            {t('signIn')}
          </button>
          <button type="button" className={`parry-btn ${mode === 'signup' ? 'parry-btn-primary' : ''}`} style={{ flex: 1 }} onClick={() => setMode('signup')}>
            {t('createAccount')}
          </button>
        </div>

        {status && <div style={{ fontSize: 12.5, color: 'var(--status-warn)' }}>{status}</div>}

        <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input type="email" required data-no-track="true" className="parry-input" placeholder={t('emailLabel')} value={email} onChange={(e) => setEmail(e.target.value)} />
          <input type="password" required minLength={6} data-no-track="true" className="parry-input" placeholder={t('passwordLabel')} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="submit" disabled={busy} className="parry-btn parry-btn-primary parry-btn-lg">
            {mode === 'signin' ? t('signIn') : t('createAccount')}
          </button>
        </form>

        <button type="button" disabled={busy} className="parry-btn parry-btn-lg" onClick={() => void signInWithPopup(auth, googleProvider)}>
          {t('continueWithGoogle')}
        </button>
      </div>
    );
  }

  return (
    <div className="parry-grid-12 parry-enter">
      {/* Left 7 cols: Profile Identity & Interactive Canvas Avatar Crop Studio */}
      <section className="parry-surface col-span-7" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {photoURL ? (
              <img src={photoURL} alt="" style={{ width: 56, height: 56, borderRadius: 9999, objectFit: 'cover', border: '1px solid var(--hairline-strong)' }} />
            ) : (
              <div style={{ width: 56, height: 56, borderRadius: 9999, backgroundColor: 'var(--accent-tonal)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 20 }}>
                {(displayName || user.email || 'P').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="display-tight" style={{ margin: 0, fontSize: 22 }}>{displayName || user.email}</h1>
              <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>
                {handle ? `@${handle} · ` : ''}{user.email}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span className={`parry-badge ${user.emailVerified ? 'parry-badge-active' : 'parry-badge-warn'}`}>
              {user.emailVerified ? t('verified') : t('unverified')}
            </span>
            <span className="parry-badge parry-badge-accent">{plan}</span>
          </div>
        </div>

        {!user.emailVerified && (
          <button
            type="button"
            disabled={busy}
            className="parry-btn"
            style={{ width: 'fit-content' }}
            onClick={async () => {
              setBusy(true);
              try {
                await sendEmailVerification(user);
                setStatus('Verification email sent.');
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('verifyEmail')}
          </button>
        )}

        {status && <div style={{ fontSize: 13, color: 'var(--status-active)' }}>{status}</div>}

        <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>Display name</label>
              <input type="text" data-no-track="true" className="parry-input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>Handle</label>
              <input type="text" data-no-track="true" className="parry-input tabular" placeholder="@handle" value={handle} onChange={(e) => setHandle(e.target.value)} />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>Focus role / bio</label>
            <input type="text" data-no-track="true" className="parry-input" placeholder="e.g. Software engineer, medical student" value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>Default session difficulty</label>
              <select data-no-track="true" className="parry-select" value={defaultDifficulty} onChange={(e) => setDefaultDifficulty(e.target.value as SessionDifficulty)}>
                <option value="standard">Standard</option>
                <option value="timeout">Timeout</option>
                <option value="deep_focus">Deep Focus</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>Desktop global shortcut</label>
              <input type="text" data-no-track="true" className="parry-input tabular" value={globalHotkey} onChange={(e) => setGlobalHotkey(e.target.value)} />
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
            <span style={{ fontSize: 13 }}>Launch at Windows startup (synced preference)</span>
            <button type="button" role="switch" aria-checked={launchAtStartup} data-checked={launchAtStartup} className="parry-switch" onClick={() => setLaunchAtStartup((v) => !v)}>
              <span className="parry-switch-thumb" />
            </button>
          </div>

          <button type="submit" disabled={busy} className="parry-btn parry-btn-primary" style={{ width: 'fit-content' }}>
            Save profile & sync
          </button>
        </form>

        {/* Interactive Canvas Avatar Crop Studio */}
        <div className="parry-surface-low" style={{ padding: 20, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontWeight: 600 }}>{t('avatarStudioTitle')}</div>
          <input type="file" accept="image/*" onChange={handleFile} />
          {cropSrc && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ width: 152, height: 152, borderRadius: 9999, overflow: 'hidden', border: '1px solid var(--hairline-strong)' }}>
                <img
                  ref={imgRef}
                  src={cropSrc}
                  alt="Preview"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: `scale(${zoom}) translate(${-panX * 0.25}%, ${-panY * 0.25}%)`,
                  }}
                />
              </div>
              <label style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                Zoom
                <input type="range" min={1} max={2.5} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} style={{ width: '100%' }} />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                  Pan X
                  <input type="range" min={-100} max={100} value={panX} onChange={(e) => setPanX(Number(e.target.value))} style={{ width: '100%' }} />
                </label>
                <label style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                  Pan Y
                  <input type="range" min={-100} max={100} value={panY} onChange={(e) => setPanY(Number(e.target.value))} style={{ width: '100%' }} />
                </label>
              </div>
              <button type="button" disabled={busy} className="parry-btn parry-btn-primary" style={{ width: 'fit-content' }} onClick={() => void handleSaveAvatar()}>
                {t('saveAvatar')}
              </button>
            </div>
          )}
          <canvas ref={canvasRef} style={{ display: 'none' }} />
        </div>
      </section>

      {/* Right 5 cols: Appearance, Language & Data Sovereignty */}
      <aside className="parry-surface-low col-span-5" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontWeight: 500 }}>{t('languageLabel')}</span>
          <LanguageSwitcher locale={locale} onChange={onChangeLocale} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
          {(['dark', 'light', 'system'] as ThemeMode[]).map((m) => (
            <button key={m} type="button" className={`parry-btn ${theme === m ? 'parry-btn-primary' : ''}`} onClick={() => onChangeTheme(m)}>
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {(
            [
              ['blue', 'Precision Blue', '#3B82F6'],
              ['monochrome', 'Pure Monochrome', '#F5F7FA'],
              ['emerald', 'Signal Emerald', '#10B981'],
              ['crimson', 'Telemetry Crimson', '#EF4444'],
            ] as Array<[AccentPreset, string, string]>
          ).map(([a, label, swatch]) => (
            <button key={a} type="button" className={`parry-btn ${accent === a ? 'parry-btn-tonal' : ''}`} style={{ justifyContent: 'flex-start', height: 34, padding: '0 10px', fontSize: 12 }} onClick={() => onChangeAccent(a)}>
              <span style={{ width: 10, height: 10, borderRadius: 9999, backgroundColor: swatch, border: '1px solid var(--hairline-strong)' }} />
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid var(--hairline)' }}>
          <span style={{ fontSize: 13 }}>Allow interaction diagnostics</span>
          <button type="button" role="switch" aria-checked={analyticsConsent} data-checked={analyticsConsent} className="parry-switch" onClick={() => onToggleAnalytics(!analyticsConsent)}>
            <span className="parry-switch-thumb" />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto', paddingTop: 12, borderTop: '1px solid var(--hairline)' }}>
          <button type="button" className="parry-btn" onClick={handleExport}>
            <IconDownload size={15} />
            Export my data (JSON)
          </button>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className="parry-btn" onClick={() => void signOut(auth)}>
              {t('signOut')}
            </button>
            <button type="button" disabled={busy} className="parry-btn" onClick={() => void handleSignOutAll()}>
              Sign out all
            </button>
          </div>

          {!confirmDelete ? (
            <button type="button" disabled={busy} className="parry-btn parry-btn-danger" onClick={() => setConfirmDelete(true)}>
              <IconTrash size={15} />
              {t('deleteAccount')}
            </button>
          ) : (
            <div className="parry-surface" style={{ padding: 14, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 12.5, color: 'var(--status-danger)' }}>{t('deleteAccountConfirm')}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" disabled={busy} className="parry-btn parry-btn-danger" style={{ flex: 1 }} onClick={() => void handleDelete()}>
                  Confirm delete
                </button>
                <button type="button" className="parry-btn" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
