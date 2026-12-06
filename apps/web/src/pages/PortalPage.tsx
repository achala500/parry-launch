import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  SPRING_DEFAULT,
  SPRING_FAST,
  TAP_PRESS,
  IconAlertCircle,
  IconCheck,
  IconDownload,
  IconFileText,
  IconLogIn,
  IconLogOut,
  IconShield,
  IconTrash,
  IconUser,
  LanguageSwitcher,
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
  type TranslateFn,
  type User,
} from '@parry/shared';

const PORTAL_COPY: Record<
  Locale,
  {
    displayName: string;
    handle: string;
    bio: string;
    bioPlaceholder: string;
    saveProfile: string;
    profileSaved: string;
    photoSaved: string;
    verificationSent: string;
    zoomLabel: string;
    panXLabel: string;
    panYLabel: string;
    themeAuto: string;
    signOutAll: string;
    confirmDeleteBtn: string;
    cancelBtn: string;
  }
> = {
  en: {
    displayName: 'Display name',
    handle: 'Handle',
    bio: 'Focus role or bio',
    bioPlaceholder: 'e.g. Writer, student, software designer',
    saveProfile: 'Save profile',
    profileSaved: 'Your account settings are saved and synced.',
    photoSaved: 'Profile photo updated.',
    verificationSent: 'Verification email sent.',
    zoomLabel: 'Zoom',
    panXLabel: 'Horizontal position',
    panYLabel: 'Vertical position',
    themeAuto: 'System',
    signOutAll: 'Sign out everywhere',
    confirmDeleteBtn: 'Confirm delete',
    cancelBtn: 'Cancel',
  },
  es: {
    displayName: 'Nombre visible',
    handle: 'Alias',
    bio: 'Rol o biografía de enfoque',
    bioPlaceholder: 'ej. Estudiante, escritor, diseñador',
    saveProfile: 'Guardar perfil',
    profileSaved: 'La configuración de tu cuenta se guardó y sincronizó.',
    photoSaved: 'Foto de perfil actualizada.',
    verificationSent: 'Correo de verificación enviado.',
    zoomLabel: 'Acercamiento',
    panXLabel: 'Posición horizontal',
    panYLabel: 'Posición vertical',
    themeAuto: 'Sistema',
    signOutAll: 'Cerrar todas las sesiones',
    confirmDeleteBtn: 'Confirmar eliminación',
    cancelBtn: 'Cancelar',
  },
  fr: {
    displayName: 'Nom affiché',
    handle: 'Identifiant',
    bio: 'Rôle ou courte bio',
    bioPlaceholder: 'ex. Étudiant, rédacteur, développeur',
    saveProfile: 'Enregistrer le profil',
    profileSaved: 'Vos préférences de compte sont enregistrées et synchronisées.',
    photoSaved: 'Photo de profil mise à jour.',
    verificationSent: 'E-mail de vérification envoyé.',
    zoomLabel: 'Zoom',
    panXLabel: 'Position horizontale',
    panYLabel: 'Position verticale',
    themeAuto: 'Système',
    signOutAll: 'Tout déconnecter',
    confirmDeleteBtn: 'Confirmer la suppression',
    cancelBtn: 'Annuler',
  },
  de: {
    displayName: 'Anzeigename',
    handle: 'Kürzel',
    bio: 'Rolle oder kurze Info',
    bioPlaceholder: 'z. B. Student, Autor, Entwickler',
    saveProfile: 'Profil speichern',
    profileSaved: 'Deine Kontoeinstellungen wurden gespeichert und synchronisiert.',
    photoSaved: 'Profilbild aktualisiert.',
    verificationSent: 'Bestätigungs-E-Mail gesendet.',
    zoomLabel: 'Zoom',
    panXLabel: 'Horizontale Position',
    panYLabel: 'Vertikale Position',
    themeAuto: 'System',
    signOutAll: 'Überall abmelden',
    confirmDeleteBtn: 'Löschung bestätigen',
    cancelBtn: 'Abbrechen',
  },
  ja: {
    displayName: '表示名',
    handle: 'ハンドル名',
    bio: '役割・メモ',
    bioPlaceholder: '例: 学生、ライター、デザイナー',
    saveProfile: 'プロフィールを保存',
    profileSaved: 'アカウント設定を保存して同期しました。',
    photoSaved: 'プロフィール写真を更新しました。',
    verificationSent: '確認メールを送信しました。',
    zoomLabel: '拡大率',
    panXLabel: '横の位置',
    panYLabel: '縦の位置',
    themeAuto: 'システム',
    signOutAll: 'すべてサインアウト',
    confirmDeleteBtn: '削除を確定',
    cancelBtn: 'キャンセル',
  },
  ko: {
    displayName: '표시 이름',
    handle: '사용자 핸들',
    bio: '역할 또는 소개',
    bioPlaceholder: '예: 대학생, 작가, 디자이너',
    saveProfile: '프로필 저장',
    profileSaved: '계정 설정이 저장되고 동기화되었습니다.',
    photoSaved: '프로필 사진이 업데이트되었습니다.',
    verificationSent: '인증 메일을 보냈습니다.',
    zoomLabel: '확대/축소',
    panXLabel: '가로 위치',
    panYLabel: '세로 위치',
    themeAuto: '시스템',
    signOutAll: '모든 기기에서 로그아웃',
    confirmDeleteBtn: '삭제 확인',
    cancelBtn: '취소',
  },
  zh: {
    displayName: '显示名称',
    handle: '用户名',
    bio: '专注角色或简介',
    bioPlaceholder: '例如：学生、作者、软件设计师',
    saveProfile: '保存资料',
    profileSaved: '您的账户设置已保存并同步。',
    photoSaved: '头像已更新。',
    verificationSent: '验证邮件已发送。',
    zoomLabel: '缩放',
    panXLabel: '水平位置',
    panYLabel: '垂直位置',
    themeAuto: '跟随系统',
    signOutAll: '退出所有设备',
    confirmDeleteBtn: '确认删除',
    cancelBtn: '取消',
  },
  pt: {
    displayName: 'Nome de exibição',
    handle: 'Identificador',
    bio: 'Área de atuação ou bio',
    bioPlaceholder: 'ex. Estudante, escritor, designer',
    saveProfile: 'Salvar perfil',
    profileSaved: 'As configurações da sua conta foram salvas e sincronizadas.',
    photoSaved: 'Foto de perfil atualizada.',
    verificationSent: 'E-mail de verificação enviado.',
    zoomLabel: 'Zoom',
    panXLabel: 'Posição horizontal',
    panYLabel: 'Posição vertical',
    themeAuto: 'Sistema',
    signOutAll: 'Sair de tudo',
    confirmDeleteBtn: 'Confirmar exclusão',
    cancelBtn: 'Cancelar',
  },
};

interface PortalPageProps {
  user: User | null;
  plan: PlanTier;
  theme: ThemeMode;
  accent: AccentPreset;
  locale: Locale;
  analyticsConsent: boolean;
  allowSignups?: boolean;
  telemetrySummary: unknown;
  t: TranslateFn;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeAccent: (accent: AccentPreset) => void;
  onChangeLocale: (locale: Locale) => void;
  onToggleAnalytics: (next: boolean) => void;
  onNavigate?: (path: string) => void;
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
  onNavigate,
}: PortalPageProps) {
  const copy = PORTAL_COPY[locale] ?? PORTAL_COPY.en;

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [photoURL, setPhotoURL] = useState<string | null>(null);
  const [defaultDifficulty, setDefaultDifficulty] = useState<SessionDifficulty>('timeout');
  const [launchAtStartup, setLaunchAtStartup] = useState(false);
  const [globalHotkey, setGlobalHotkey] = useState('Ctrl+Shift+P');
  const [tosAcceptedVersion, setTosAcceptedVersion] = useState<string | null>(null);

  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const auth = getFirebaseAuth();
  const db = getFirebaseDb();

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName || '');
    setPhotoURL(user.photoURL || null);
    void getDoc(doc(db, 'users', user.uid))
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
        if (typeof d.tosAcceptedVersion === 'string') setTosAcceptedVersion(d.tosAcceptedVersion);
      })
      .catch(() => {});
  }, [user, db]);

  const planLabel = (tier: PlanTier) => {
    switch (tier) {
      case 'pro_monthly':
        return t('planProMonthly');
      case 'pro_yearly':
        return t('planProYearly');
      case 'lifetime_vip':
        return t('planLifetime');
      default:
        return t('planFree');
    }
  };

  const handleAuth = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (mode === 'signup' && !allowSignups) {
      setNotice({ kind: 'err', text: t('errAuthDisabled') });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const cred =
        mode === 'signin'
          ? await signInWithEmailAndPassword(auth, email.trim(), password)
          : await createUserWithEmailAndPassword(auth, email.trim(), password);
      const profileRes = await ensureUserProfile(db, cred.user);
      if (profileRes.permissionDenied) {
        setNotice({ kind: 'err', text: t('errPermissionDenied') });
      }
      setEmail('');
      setPassword('');
    } catch (err) {
      setNotice({ kind: 'err', text: mapFirebaseError(err, t).message });
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await ensureUserProfile(db, cred.user);
    } catch (err) {
      setNotice({ kind: 'err', text: mapFirebaseError(err, t).message });
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const cred = await signInWithPopup(auth, googleSwitchAccountProvider);
      await ensureUserProfile(db, cred.user);
    } catch (err) {
      setNotice({ kind: 'err', text: mapFirebaseError(err, t).message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!user) return;
    setBusy(true);
    setNotice(null);
    try {
      const cleanHandle = handle
        .trim()
        .replace(/^@+/, '')
        .replace(/[^a-zA-Z0-9_.-]/g, '')
        .slice(0, 28);
      const cleanName = displayName.trim() || user.email?.split('@')[0] || 'Member';
      const result = await ensureUserProfile(db, user, {
        displayName: cleanName,
        handle: cleanHandle,
        bio: bio.trim().slice(0, 140),
        theme,
        accent,
        locale,
        defaultDifficulty,
        launchAtStartup,
        globalHotkey: globalHotkey.trim() || 'Ctrl+Shift+P',
      });
      if (!result.ok) {
        setNotice({
          kind: 'err',
          text: mapFirebaseError(result.error, t).message,
        });
        return;
      }
      if (cleanName) {
        await updateProfile(user, { displayName: cleanName }).catch(() => {});
      }
      setHandle(cleanHandle);
      setNotice({ kind: 'ok', text: copy.profileSaved });
    } catch (err) {
      setNotice({ kind: 'err', text: mapFirebaseError(err, t).message });
    } finally {
      setBusy(false);
    }
  };

  const handleFile = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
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
    setNotice(null);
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
        doc(db, 'users', user.uid),
        { photoURL: dataUrl, updatedAt: new Date().toISOString() },
        { merge: true },
      );
      setPhotoURL(dataUrl);
      setNotice({ kind: 'ok', text: copy.photoSaved });
      setCropSrc(null);
    } catch (err) {
      setNotice({ kind: 'err', text: mapFirebaseError(err, t).message });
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
    setNotice(null);
    try {
      await setDoc(
        doc(db, 'users', user.uid),
        { sessionVersion: Date.now(), updatedAt: new Date().toISOString() },
        { merge: true },
      ).catch(() => {});
      await signOut(auth);
    } catch (err) {
      setNotice({ kind: 'err', text: mapFirebaseError(err, t).message });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!user) return;
    setBusy(true);
    setNotice(null);
    try {
      await purgeUserTelemetry(user.uid);
      await deleteDoc(doc(db, 'users', user.uid)).catch(() => {});
      await deleteUser(user);
      setConfirmDelete(false);
    } catch (err) {
      setNotice({ kind: 'err', text: mapFirebaseError(err, t).message });
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING_DEFAULT}
        style={{ display: 'contents' }}
      >
        <div
          className="parry-surface"
          style={{
            maxWidth: 440,
            margin: '20px auto',
            padding: 28,
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <IconUser size={18} />
            <h1 className="display-tight" style={{ margin: 0, fontSize: 22 }}>
              {t('accountHub')}
            </h1>
          </div>
          <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.55 }}>
            {t('signInModalSub')}
          </p>

          <motion.button
            whileHover={{ y: -1, scale: 1.01 }}
            whileTap={TAP_PRESS}
            transition={SPRING_FAST}
            type="button"
            disabled={busy}
            className="parry-btn parry-btn-primary parry-btn-lg"
            data-track-id="portal-google-signin"
            onClick={() => void handleGoogleSignIn()}
          >
            <IconShield size={16} />
            <span>{t('continueWithGoogle')}</span>
          </motion.button>

          <div style={{ display: 'flex', gap: 8 }}>
            <motion.button
              whileTap={TAP_PRESS}
              transition={SPRING_FAST}
              type="button"
              className="parry-btn"
              style={{
                position: 'relative',
                flex: 1,
                color: mode === 'signin' ? 'var(--accent-text)' : 'var(--ink)',
                borderColor: mode === 'signin' ? 'transparent' : 'var(--hairline-strong)',
                backgroundColor: 'transparent',
              }}
              onClick={() => {
                setMode('signin');
                setNotice(null);
              }}
            >
              {mode === 'signin' && (
                <motion.span
                  layoutId="portal-auth-mode-pill"
                  transition={SPRING_FAST}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 'inherit',
                    backgroundColor: 'var(--accent-tonal)',
                    border: '1px solid var(--accent-border)',
                  }}
                />
              )}
              <span style={{ position: 'relative', zIndex: 1 }}>{t('signIn')}</span>
            </motion.button>
            <motion.button
              whileTap={TAP_PRESS}
              transition={SPRING_FAST}
              type="button"
              disabled={!allowSignups}
              className="parry-btn"
              style={{
                position: 'relative',
                flex: 1,
                color: mode === 'signup' ? 'var(--accent-text)' : 'var(--ink)',
                borderColor: mode === 'signup' ? 'transparent' : 'var(--hairline-strong)',
                backgroundColor: 'transparent',
              }}
              onClick={() => {
                setMode('signup');
                setNotice(null);
              }}
            >
              {mode === 'signup' && (
                <motion.span
                  layoutId="portal-auth-mode-pill"
                  transition={SPRING_FAST}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    borderRadius: 'inherit',
                    backgroundColor: 'var(--accent-tonal)',
                    border: '1px solid var(--accent-border)',
                  }}
                />
              )}
              <span style={{ position: 'relative', zIndex: 1 }}>{t('createAccount')}</span>
            </motion.button>
          </div>

          {!allowSignups && (
            <div style={{ fontSize: 12.5, color: 'var(--ink-2)' }}>{t('errAuthDisabled')}</div>
          )}

          <AnimatePresence>
            {notice && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={SPRING_FAST}
                role="alert"
                style={{
                  padding: '10px 12px',
                  borderRadius: 10,
                  fontSize: 13,
                  backgroundColor:
                    notice.kind === 'err' ? 'var(--status-danger-tonal)' : 'var(--status-active-tonal)',
                  color: notice.kind === 'err' ? 'var(--status-danger)' : 'var(--status-active)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <IconAlertCircle size={15} />
                <span>{notice.text}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
            <motion.button
              whileHover={{ y: -1, scale: 1.01 }}
              whileTap={TAP_PRESS}
              transition={SPRING_FAST}
              type="submit"
              disabled={busy || (mode === 'signup' && !allowSignups)}
              className="parry-btn parry-btn-lg"
              style={{ borderColor: 'var(--hairline-strong)' }}
            >
              <IconLogIn size={15} />
              <span>{mode === 'signin' ? t('signIn') : t('createAccount')}</span>
            </motion.button>
          </form>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="parry-grid-12"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING_DEFAULT}
      style={{ alignItems: 'start' }}
    >
      {/* Left 7 cols: Profile & Canvas Avatar Crop Studio */}
      <section
        className="parry-surface col-span-7"
        style={{
          padding: 'clamp(20px, 3vw, 28px)',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName || user.email || ''}
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 9999,
                  objectFit: 'cover',
                  border: '1px solid var(--hairline-strong)',
                }}
              />
            ) : (
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 9999,
                  backgroundColor: 'var(--accent-tonal)',
                  color: 'var(--accent-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: 20,
                }}
              >
                {(displayName || user.email || 'P').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="display-tight" style={{ margin: 0, fontSize: 22 }}>
                {displayName || user.email}
              </h1>
              <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 2 }}>
                {handle ? `@${handle} · ` : ''}
                {user.email}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <span
              className={`parry-badge ${
                user.emailVerified ? 'parry-badge-active' : 'parry-badge-warn'
              }`}
            >
              {user.emailVerified ? t('verified') : t('unverified')}
            </span>
            <span className="parry-badge parry-badge-accent">{planLabel(plan)}</span>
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
              setNotice(null);
              try {
                await sendEmailVerification(user);
                setNotice({ kind: 'ok', text: copy.verificationSent });
              } catch (err) {
                setNotice({ kind: 'err', text: mapFirebaseError(err, t).message });
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('verifyEmail')}
          </button>
        )}

        {notice && (
          <div
            role={notice.kind === 'err' ? 'alert' : 'status'}
            className="parry-surface-low"
            style={{
              padding: '12px 14px',
              borderRadius: 12,
              fontSize: 13,
              backgroundColor:
                notice.kind === 'err' ? 'var(--status-danger-tonal)' : 'var(--status-active-tonal)',
              color: notice.kind === 'err' ? 'var(--status-danger)' : 'var(--status-active)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {notice.kind === 'err' ? <IconAlertCircle size={15} /> : <IconCheck size={15} />}
            <span>{notice.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 12,
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                {copy.displayName}
              </label>
              <input
                type="text"
                data-no-track="true"
                className="parry-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                {copy.handle}
              </label>
              <input
                type="text"
                data-no-track="true"
                className="parry-input tabular"
                placeholder="@handle"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
              {copy.bio}
            </label>
            <input
              type="text"
              data-no-track="true"
              className="parry-input"
              placeholder={copy.bioPlaceholder}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: 12,
            }}
          >
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                {t('difficultyLabel')}
              </label>
              <select
                data-no-track="true"
                className="parry-select"
                value={defaultDifficulty}
                onChange={(e) => setDefaultDifficulty(e.target.value as SessionDifficulty)}
              >
                <option value="standard">{t('difficultyStandard')}</option>
                <option value="timeout">{t('difficultyTimeout')}</option>
                <option value="deep_focus">{t('difficultyDeepFocus')}</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: 'var(--ink-2)', marginBottom: 6 }}>
                {t('globalHotkeyLabel')}
              </label>
              <input
                type="text"
                data-no-track="true"
                className="parry-input tabular"
                value={globalHotkey}
                onChange={(e) => setGlobalHotkey(e.target.value)}
              />
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              paddingTop: 4,
            }}
          >
            <span style={{ fontSize: 13 }}>{t('launchAtStartup')}</span>
            <button
              type="button"
              role="switch"
              aria-checked={launchAtStartup}
              aria-label={t('launchAtStartup')}
              data-checked={launchAtStartup}
              className="parry-switch"
              onClick={() => setLaunchAtStartup((v) => !v)}
            >
              <span className="parry-switch-thumb" />
            </button>
          </div>

          <button type="submit" disabled={busy} className="parry-btn parry-btn-primary" style={{ width: 'fit-content' }}>
            {copy.saveProfile}
          </button>
        </form>

        {/* Canvas Avatar Crop Studio */}
        <div
          className="parry-surface-low"
          style={{ padding: 20, borderRadius: 16, display: 'flex', flexDirection: 'column', gap: 12 }}
        >
          <div style={{ fontWeight: 600 }}>{t('avatarStudioTitle')}</div>
          <div>
            <label
              className="parry-btn"
              style={{
                display: 'inline-flex',
                cursor: 'pointer',
                borderColor: 'var(--hairline-strong)',
              }}
            >
              <span>{t('uploadAvatar')}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFile}
                style={{ display: 'none' }}
              />
            </label>
          </div>
          {cropSrc && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  width: 152,
                  height: 152,
                  borderRadius: 9999,
                  overflow: 'hidden',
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
              <label style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                {copy.zoomLabel}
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
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                  {copy.panXLabel}
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    value={panX}
                    onChange={(e) => setPanX(Number(e.target.value))}
                    style={{ width: '100%' }}
                  />
                </label>
                <label style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                  {copy.panYLabel}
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
                style={{ width: 'fit-content' }}
                onClick={() => void handleSaveAvatar()}
              >
                {t('saveAvatar')}
              </button>
            </div>
          )}
          <canvas ref={canvasRef} style={{ display: 'none' }} />
        </div>
      </section>

      {/* Right 5 cols: Appearance, Language, Terms & Data Controls */}
      <aside
        className="parry-surface-low col-span-5"
        style={{
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          alignSelf: 'start',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span style={{ fontWeight: 500 }}>{t('languageLabel')}</span>
          <LanguageSwitcher locale={locale} onChange={onChangeLocale} ariaLabel={t('languageLabel')} />
        </div>

        <div>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', marginBottom: 8 }}>
            {t('appearanceTitle')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
            {(
              [
                ['dark', t('themeDark')],
                ['light', t('themeLight')],
                ['system', copy.themeAuto],
              ] as Array<[ThemeMode, string]>
            ).map(([m, label]) => {
              const active = theme === m;
              return (
                <motion.button
                  key={m}
                  whileTap={TAP_PRESS}
                  transition={SPRING_FAST}
                  type="button"
                  aria-pressed={active}
                  className="parry-btn"
                  style={{
                    position: 'relative',
                    padding: '0 8px',
                    fontSize: 12,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    color: active ? '#fff' : 'var(--ink)',
                    borderColor: active ? 'transparent' : 'var(--hairline-strong)',
                    backgroundColor: active ? 'transparent' : 'var(--s)',
                  }}
                  onClick={() => onChangeTheme(m)}
                >
                  {active && (
                    <motion.span
                      layoutId="portal-theme-pill"
                      transition={SPRING_FAST}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 'inherit',
                        backgroundColor: 'var(--accent)',
                      }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 1 }}>{label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', marginBottom: 8 }}>
            {t('accentPresetLabel')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8 }}>
            {(
              [
                ['blue', t('accentBlue'), '#3B82F6'],
                ['monochrome', t('accentMonochrome'), '#F5F7FA'],
                ['emerald', t('accentEmerald'), '#10B981'],
                ['crimson', t('accentCrimson'), '#EF4444'],
              ] as Array<[AccentPreset, string, string]>
            ).map(([a, label, swatch]) => {
              const active = accent === a;
              return (
                <motion.button
                  key={a}
                  whileHover={{ y: -1, scale: 1.01 }}
                  whileTap={TAP_PRESS}
                  transition={SPRING_FAST}
                  type="button"
                  aria-pressed={active}
                  className="parry-btn"
                  style={{
                    position: 'relative',
                    justifyContent: 'flex-start',
                    height: 36,
                    padding: '0 10px',
                    fontSize: 12.5,
                    color: active ? 'var(--accent-text)' : 'var(--ink)',
                    borderColor: active ? 'transparent' : 'var(--hairline-strong)',
                    backgroundColor: 'transparent',
                  }}
                  onClick={() => onChangeAccent(a)}
                >
                  {active && (
                    <motion.span
                      layoutId="portal-accent-pill"
                      transition={SPRING_FAST}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        borderRadius: 'inherit',
                        backgroundColor: 'var(--accent-tonal)',
                        border: '1px solid var(--accent-border)',
                      }}
                    />
                  )}
                  <motion.span
                    animate={{ scale: active ? 1.18 : 1 }}
                    transition={SPRING_FAST}
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      width: 10,
                      height: 10,
                      borderRadius: 9999,
                      backgroundColor: swatch,
                      border: '1px solid var(--hairline-strong)',
                      flexShrink: 0,
                    }}
                  />
                  <span style={{ position: 'relative', zIndex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {label}
                  </span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            paddingTop: 12,
            borderTop: '1px solid var(--hairline)',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13.5, fontWeight: 500 }}>{t('privacyDiagnostics')}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.45, marginTop: 2 }}>
              {t('privacyDiagnosticsDesc')}
            </div>
          </div>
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

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingTop: 12,
            borderTop: '1px solid var(--hairline)',
            fontSize: 12.5,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IconFileText size={15} />
            <span>
              {t('tosModalTitle')} ({t('tosVersionLabel')} {tosAcceptedVersion || TOS_VERSION})
            </span>
          </div>
          {onNavigate && (
            <button
              type="button"
              className="parry-btn parry-btn-ghost"
              style={{ height: 30, padding: '0 8px', fontSize: 12 }}
              onClick={() => onNavigate('/legal/terms')}
            >
              {t('tosReadAgain')}
            </button>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            paddingTop: 12,
            borderTop: '1px solid var(--hairline)',
          }}
        >
          <button type="button" className="parry-btn" onClick={handleExport}>
            <IconDownload size={15} />
            <span>{t('exportJson')}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            className="parry-btn"
            data-track-id="portal-switch-account"
            onClick={() => void handleSwitchAccount()}
          >
            <IconUser size={15} />
            <span>{t('switchAccount')}</span>
          </button>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className="parry-btn"
              onClick={() => void signOut(auth)}
            >
              <IconLogOut size={14} />
              <span>{t('signOut')}</span>
            </button>
            <button
              type="button"
              disabled={busy}
              className="parry-btn"
              onClick={() => void handleSignOutAll()}
            >
              <span>{copy.signOutAll}</span>
            </button>
          </div>

          {!confirmDelete ? (
            <button
              type="button"
              disabled={busy}
              className="parry-btn parry-btn-danger"
              onClick={() => setConfirmDelete(true)}
            >
              <IconTrash size={15} />
              <span>{t('deleteAccount')}</span>
            </button>
          ) : (
            <div
              className="parry-surface"
              style={{ padding: 14, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div style={{ fontSize: 12.5, color: 'var(--status-danger)', lineHeight: 1.45 }}>
                {t('deleteAccountConfirm')}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  disabled={busy}
                  className="parry-btn parry-btn-danger"
                  style={{ flex: 1 }}
                  onClick={() => void handleDelete()}
                >
                  {copy.confirmDeleteBtn}
                </button>
                <button
                  type="button"
                  className="parry-btn"
                  onClick={() => setConfirmDelete(false)}
                >
                  {copy.cancelBtn}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </motion.div>
  );
}
