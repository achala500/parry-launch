import { useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  IconAlertCircle,
  IconCheck,
  IconExternal,
  IconShield,
  ParryMark,
  createTranslator,
  ensureUserProfile,
  getFirebaseAuth,
  getFirebaseDb,
  googleProvider,
  mapFirebaseError,
  signInWithPopup,
  type Locale,
  type TranslateFn,
} from '@parry/shared';

const DESKTOP_AUTH_COPY: Record<
  Locale,
  {
    promptDesc: string;
    doneTitle: string;
    doneDesc: string;
    invalidLink: string;
    signingIn: string;
  }
> = {
  en: {
    promptDesc: 'Sign in with Google below to connect your account to the PARRY app on Windows.',
    doneTitle: 'Connected to PARRY Desktop',
    doneDesc: 'Your sign-in has been sent back to the Windows app. You can close this browser tab.',
    invalidLink: 'This sign-in link is incomplete. Please start Google sign-in again from the PARRY desktop app.',
    signingIn: 'Signing in...',
  },
  es: {
    promptDesc: 'Inicia sesión con Google abajo para conectar tu cuenta con PARRY en Windows.',
    doneTitle: 'Conectado con PARRY Escritorio',
    doneDesc: 'Tu sesión se ha enviado a la aplicación de Windows. Ya puedes cerrar esta pestaña.',
    invalidLink: 'Este enlace de inicio de sesión está incompleto. Vuelve a iniciarlo desde la aplicación de escritorio PARRY.',
    signingIn: 'Iniciando sesión...',
  },
  fr: {
    promptDesc: 'Connectez-vous avec Google ci-dessous pour relier votre compte à PARRY sur Windows.',
    doneTitle: 'Connecté à PARRY Bureau',
    doneDesc: 'Votre session a été transmise à l’application Windows. Vous pouvez fermer cet onglet.',
    invalidLink: 'Ce lien de connexion est incomplet. Relancez la connexion depuis l’application de bureau PARRY.',
    signingIn: 'Connexion en cours...',
  },
  de: {
    promptDesc: 'Melde dich unten mit Google an, um dein Konto mit der PARRY Windows-App zu verbinden.',
    doneTitle: 'Mit PARRY Desktop verbunden',
    doneDesc: 'Deine Anmeldung wurde an die Windows-App übergeben. Du kannst diesen Tab schließen.',
    invalidLink: 'Dieser Anmeldelink ist unvollständig. Bitte starte die Anmeldung erneut in der PARRY Desktop-App.',
    signingIn: 'Anmeldung läuft...',
  },
  ja: {
    promptDesc: '下からGoogleでサインインして、Windows版PARRYアプリとアカウントを連携します。',
    doneTitle: 'PARRY デスクトップに接続しました',
    doneDesc: 'サインイン情報がWindowsアプリへ送られました。このタブを閉じて構いません。',
    invalidLink: 'サインインリンクが不完全です。PARRYデスクトップアプリからもう一度やり直してください。',
    signingIn: 'サインイン中...',
  },
  ko: {
    promptDesc: '아래에서 Google로 로그인하여 Windows용 PARRY 앱에 계정을 연결하세요.',
    doneTitle: 'PARRY 데스크톱에 연결됨',
    doneDesc: '로그인 정보가 Windows 앱으로 전달되었습니다. 이 브라우저 탭을 닫으셔도 됩니다.',
    invalidLink: '이 로그인 링크가 올바르지 않습니다. PARRY 데스크톱 앱에서 다시 시작해 주세요.',
    signingIn: '로그인 중...',
  },
  zh: {
    promptDesc: '在下方使用 Google 登录，将您的账户连接到 Windows 版 PARRY 应用。',
    doneTitle: '已连接到 PARRY 桌面版',
    doneDesc: '您的登录信息已安全传回 Windows 应用，现在可以关闭此浏览器标签页。',
    invalidLink: '此登录链接不完整，请从 PARRY 桌面应用重新发起登录。',
    signingIn: '正在登录...',
  },
  pt: {
    promptDesc: 'Entre com o Google abaixo para conectar sua conta ao aplicativo PARRY no Windows.',
    doneTitle: 'Conectado ao PARRY Desktop',
    doneDesc: 'Seu acesso foi enviado para o aplicativo Windows. Você já pode fechar esta guia.',
    invalidLink: 'Este link de login está incompleto. Inicie novamente pelo aplicativo PARRY no Windows.',
    signingIn: 'Entrando...',
  },
};

interface DesktopAuthPageProps {
  t?: TranslateFn;
  locale?: Locale;
}

export function DesktopAuthPage({ t: providedT, locale = 'en' }: DesktopAuthPageProps) {
  const t = providedT ?? createTranslator(locale);
  const copy = DESKTOP_AUTH_COPY[locale] ?? DESKTOP_AUTH_COPY.en;

  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const state = params.get('state') || '';
  const portNum = Number(params.get('port') || '0');
  const validRequest = Boolean(
    state.startsWith('parry_') && Number.isInteger(portNum) && portNum >= 1024 && portNum <= 65535,
  );

  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [deepLinkUrl, setDeepLinkUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    if (!validRequest) return;
    setBusy(true);
    setError(null);
    try {
      const result = await signInWithPopup(getFirebaseAuth(), googleProvider);
      await ensureUserProfile(getFirebaseDb(), result.user);
      const cred = GoogleAuthProvider.credentialFromResult(result);
      const idToken = cred?.idToken;
      if (!idToken) {
        setError(t('errGeneric'));
        return;
      }

      const payload = {
        state,
        idToken,
        email: result.user.email || '',
        displayName: result.user.displayName || '',
      };

      const fallbackUri = `parry://auth?state=${encodeURIComponent(state)}&idToken=${encodeURIComponent(idToken)}&email=${encodeURIComponent(payload.email)}&displayName=${encodeURIComponent(payload.displayName)}`;
      setDeepLinkUrl(fallbackUri);

      try {
        const res = await fetch(`http://127.0.0.1:${portNum}/auth/callback`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          setDone(true);
          return;
        }
      } catch {
        // Fall through to parry:// custom URI scheme
      }

      window.location.href = fallbackUri;
      setDone(true);
    } catch (err) {
      setError(mapFirebaseError(err, t).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="parry-surface parry-enter"
      style={{
        maxWidth: 480,
        margin: '36px auto',
        padding: 32,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        gap: 18,
      }}
    >
      <div
        style={{
          width: 52,
          height: 52,
          borderRadius: 16,
          backgroundColor: 'var(--accent-tonal)',
          color: 'var(--accent-text)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {done ? <IconCheck size={24} /> : <ParryMark size={26} />}
      </div>

      <div>
        <h1 className="display-tight" style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>
          {done ? copy.doneTitle : t('signInModalTitle')}
        </h1>
        <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.6 }}>
          {done ? copy.doneDesc : copy.promptDesc}
        </p>
      </div>

      {!validRequest && (
        <div
          className="parry-surface-low"
          style={{
            padding: 14,
            borderRadius: 12,
            fontSize: 13,
            color: 'var(--status-warn)',
            width: '100%',
            lineHeight: 1.5,
          }}
        >
          {copy.invalidLink}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="parry-surface-low"
          style={{
            padding: 12,
            borderRadius: 12,
            fontSize: 13,
            color: 'var(--status-danger)',
            backgroundColor: 'var(--status-danger-tonal)',
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            textAlign: 'left',
          }}
        >
          <span style={{ flexShrink: 0, display: 'flex' }}>
            <IconAlertCircle size={15} />
          </span>
          <span>{error}</span>
        </div>
      )}

      {validRequest && !done && (
        <button
          type="button"
          disabled={busy}
          className="parry-btn parry-btn-primary parry-btn-lg"
          style={{ width: '100%' }}
          data-track-id="desktop-auth-google-btn"
          onClick={() => void handleGoogleSignIn()}
        >
          <IconShield size={16} />
          <span>{busy ? copy.signingIn : t('continueWithGoogle')}</span>
        </button>
      )}

      {done && deepLinkUrl && (
        <a
          href={deepLinkUrl}
          className="parry-btn parry-btn-tonal"
          style={{ textDecoration: 'none' }}
        >
          <IconExternal size={15} />
          <span>{t('desktopAuthOpenApp')}</span>
        </a>
      )}

      <div
        className="parry-surface-low"
        style={{
          padding: 14,
          borderRadius: 12,
          fontSize: 12.5,
          color: 'var(--ink-2)',
          width: '100%',
          lineHeight: 1.55,
        }}
      >
        {t('desktopAuthGoogleNote')}
      </div>
    </div>
  );
}
