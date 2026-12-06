import { useMemo, useState } from 'react';
import {
  GoogleAuthProvider,
  IconCheck,
  IconExternal,
  IconShield,
  ParryMark,
  getFirebaseAuth,
  googleProvider,
  signInWithPopup,
} from '@parry/shared';

export function DesktopAuthPage() {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const state = params.get('state') || '';
  const portNum = Number(params.get('port') || '0');
  const validRequest = Boolean(state.startsWith('parry_') && portNum >= 1024 && portNum <= 65535);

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
      const cred = GoogleAuthProvider.credentialFromResult(result);
      const idToken = cred?.idToken;
      if (!idToken) {
        throw new Error('Google did not return an ID token. Please try again.');
      }

      const payload = {
        state,
        idToken,
        email: result.user.email || '',
        displayName: result.user.displayName || '',
      };

      const fallbackUri = `parry://auth?state=${encodeURIComponent(state)}&idToken=${encodeURIComponent(idToken)}&email=${encodeURIComponent(payload.email)}&displayName=${encodeURIComponent(payload.displayName)}`;
      setDeepLinkUrl(fallbackUri);

      // Hand off to local ephemeral loopback listener first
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
      setError(err instanceof Error ? err.message : 'Sign-in could not be completed.');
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
          color: 'var(--accent)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {done ? <IconCheck size={24} /> : <ParryMark size={26} />}
      </div>

      <div>
        <h1 className="display-tight" style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>
          {done ? 'Connected to PARRY Desktop' : 'Sign in to PARRY Desktop'}
        </h1>
        <p style={{ margin: '8px 0 0', fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.6 }}>
          {done
            ? 'Your verified session has been handed back to the Windows app. You can close this browser tab.'
            : 'Complete Google sign-in below to connect your Windows app over a verified local callback.'}
        </p>
      </div>

      {!validRequest && (
        <div className="parry-surface-low" style={{ padding: 14, borderRadius: 12, fontSize: 13, color: 'var(--status-warn)', width: '100%' }}>
          This sign-in link is missing a valid desktop session nonce. Please launch browser sign-in from the PARRY desktop Account panel.
        </div>
      )}

      {error && (
        <div className="parry-surface-low" style={{ padding: 12, borderRadius: 12, fontSize: 13, color: 'var(--status-danger)', width: '100%' }}>
          {error}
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
          {busy ? 'Signing in...' : 'Continue with Google'}
        </button>
      )}

      {done && deepLinkUrl && (
        <a
          href={deepLinkUrl}
          className="parry-btn parry-btn-tonal"
          style={{ textDecoration: 'none' }}
        >
          <IconExternal size={15} />
          Open PARRY Desktop
        </a>
      )}

      <div
        className="parry-surface-low"
        style={{
          padding: 12,
          borderRadius: 12,
          fontSize: 12.5,
          color: 'var(--ink-2)',
          width: '100%',
          lineHeight: 1.55,
        }}
      >
        Use Google above for one-click browser sign-in. For email and password accounts, sign in directly inside the PARRY desktop Account panel.
      </div>
    </div>
  );
}
