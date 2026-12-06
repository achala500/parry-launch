import React, { useRef, useState } from 'react';
import {
  IconDownload,
  IconTrash,
  IconUser,
  LanguageSwitcher,
  createUserWithEmailAndPassword,
  deleteDoc,
  deleteUser,
  doc,
  getFirebaseAuth,
  getFirebaseDb,
  googleProvider,
  purgeUserTelemetry,
  setDoc,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type AccentPreset,
  type Locale,
  type PlanTier,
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

  // Avatar Crop Studio state
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const auth = getFirebaseAuth();

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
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

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCropSrc(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleSaveAvatar = async () => {
    if (!user || !cropSrc || !canvasRef.current || !imgRef.current) return;
    setBusy(true);
    try {
      const ctx = canvasRef.current.getContext('2d');
      if (!ctx) return;
      const size = 192;
      canvasRef.current.width = size;
      canvasRef.current.height = size;
      const img = imgRef.current;
      const minSide = Math.min(img.naturalWidth, img.naturalHeight);
      const cropSide = minSide / zoom;
      const sx = (img.naturalWidth - cropSide) / 2;
      const sy = (img.naturalHeight - cropSide) / 2;
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, size, size);
      const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.84);
      await setDoc(doc(getFirebaseDb(), 'users', user.uid), { photoURL: dataUrl, updatedAt: new Date().toISOString() }, { merge: true });
      try {
        await updateProfile(user, { photoURL: dataUrl });
      } catch {
        // data URLs may exceed Auth photoURL limit; Firestore stores it cleanly
      }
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
      plan,
      preferences: { theme, accent, locale },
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

  const handleDelete = async () => {
    if (!user) return;
    setBusy(true);
    try {
      await purgeUserTelemetry(user.uid);
      await deleteDoc(doc(getFirebaseDb(), 'users', user.uid));
      await deleteUser(user);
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
      {/* Left 7 cols: Profile & Avatar Crop Studio */}
      <section className="parry-surface col-span-7" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h1 className="display-tight" style={{ margin: 0, fontSize: 22 }}>{user.displayName || user.email}</h1>
            <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>{user.email}</div>
          </div>
          <span className="parry-badge parry-badge-accent">{plan}</span>
        </div>

        {status && <div style={{ fontSize: 13, color: 'var(--status-active)' }}>{status}</div>}

        <div className="parry-surface-low" style={{ padding: 20, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ fontWeight: 600 }}>{t('avatarStudioTitle')}</div>
          <input type="file" accept="image/*" onChange={handleFile} />
          {cropSrc && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ width: 160, height: 160, borderRadius: 9999, overflow: 'hidden', border: '1px solid var(--hairline-strong)' }}>
                <img
                  ref={imgRef}
                  src={cropSrc}
                  alt="Preview"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${zoom})` }}
                />
              </div>
              <input type="range" min={1} max={2.5} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
              <button type="button" disabled={busy} className="parry-btn parry-btn-primary" onClick={() => void handleSaveAvatar()}>
                {t('saveAvatar')}
              </button>
            </div>
          )}
          <canvas ref={canvasRef} style={{ display: 'none' }} />
        </div>
      </section>

      {/* Right 5 cols: Preferences, Data Export & Account Deletion */}
      <aside className="parry-surface-low col-span-5" style={{ padding: 28, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontWeight: 500 }}>{t('languageLabel')}</span>
          <LanguageSwitcher locale={locale} onChange={onChangeLocale} />
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className={`parry-btn ${theme === 'dark' ? 'parry-btn-primary' : ''}`} style={{ flex: 1 }} onClick={() => onChangeTheme('dark')}>
            Dark
          </button>
          <button type="button" className={`parry-btn ${theme === 'light' ? 'parry-btn-primary' : ''}`} style={{ flex: 1 }} onClick={() => onChangeTheme('light')}>
            Light
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {(['blue', 'monochrome', 'emerald', 'crimson'] as AccentPreset[]).map((a) => (
            <button key={a} type="button" className={`parry-btn ${accent === a ? 'parry-btn-tonal' : ''}`} style={{ height: 32, padding: '0 10px', fontSize: 12 }} onClick={() => onChangeAccent(a)}>
              {a}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid var(--hairline)' }}>
          <span style={{ fontSize: 13 }}>{t('privacyDiagnostics')}</span>
          <button type="button" role="switch" aria-checked={analyticsConsent} data-checked={analyticsConsent} className="parry-switch" onClick={() => onToggleAnalytics(!analyticsConsent)}>
            <span className="parry-switch-thumb" />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 'auto', paddingTop: 12, borderTop: '1px solid var(--hairline)' }}>
          <button type="button" className="parry-btn" onClick={handleExport}>
            <IconDownload size={15} />
            {t('exportJson')}
          </button>
          <button type="button" className="parry-btn" onClick={() => void signOut(auth)}>
            {t('signOut')}
          </button>
          <button type="button" disabled={busy} className="parry-btn parry-btn-danger" onClick={() => void handleDelete()}>
            <IconTrash size={15} />
            {t('deleteAccount')}
          </button>
        </div>
      </aside>
    </div>
  );
}
