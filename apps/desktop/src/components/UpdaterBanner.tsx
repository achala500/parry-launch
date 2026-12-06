import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Download,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  SPRING_DEFAULT,
  SPRING_FAST,
  TAP_PRESS,
  type Locale,
} from '@parry/shared';
import {
  installUpdateResilient,
  listenUpdateProgress,
  type UpdateInfo,
  type UpdateProgressEvent,
} from '../bridge';

export interface UpdaterBannerProps {
  visibleVersion: string;
  releaseNotes?: string;
  urgency?: 'normal' | 'recommended' | 'required' | string;
  nativeUpdate: UpdateInfo | null;
  locale: Locale;
  onDismiss: () => void;
}

const FALLBACK_INSTALLER_URL = 'https://parry-focus.web.app/downloads/PARRY-Setup-latest.exe';

export function UpdaterBanner({
  visibleVersion,
  releaseNotes,
  urgency,
  nativeUpdate,
  onDismiss,
}: UpdaterBannerProps) {
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [phase, setPhase] = useState<UpdateProgressEvent['phase']>('downloading');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setPct(0);
    setPhase('downloading');
    setBusy(false);
  }, [visibleVersion]);

  useEffect(() => {
    if (!busy) return;
    let unlisten: (() => void) | null = null;
    void listenUpdateProgress((ev) => {
      setPhase(ev.phase);
      setPct((prev) => Math.max(prev, Math.min(100, Math.round(ev.percent))));
    }).then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, [busy]);

  const targetVersion = nativeUpdate?.version || visibleVersion;
  const resolvedNotes =
    nativeUpdate?.notes ||
    releaseNotes ||
    'Signed Windows engine update with GPU animations and verified self-updater.';

  const handleInstall = async () => {
    if (!visibleVersion || busy) return;
    setBusy(true);
    setErrorMsg(null);
    setPhase('downloading');
    setPct(2);
    try {
      await installUpdateResilient({
        version: targetVersion,
        nativeUpdate,
        onProgress: (nextPct, nextPhase) => {
          setPhase(nextPhase);
          setPct(Math.max(0, Math.min(100, Math.round(nextPct))));
        },
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : 'Update installation could not complete automatically.';
      setErrorMsg(msg);
      setBusy(false);
    }
  };

  const manualInstallerUrl = targetVersion
    ? `https://parry-focus.web.app/downloads/PARRY_${targetVersion}_x64-setup.exe`
    : FALLBACK_INSTALLER_URL;

  const phaseLabel = (() => {
    if (phase === 'verifying') return `Verifying SHA-256 checksum... ${pct}%`;
    if (phase === 'installing') return `Restarting to install v${targetVersion}...`;
    return `Downloading v${targetVersion}... ${pct}%`;
  })();

  const isRequired = urgency === 'required' || urgency === 'recommended';

  return (
    <AnimatePresence initial={false}>
      {visibleVersion && (
        <motion.div
          key={visibleVersion}
          initial={{ opacity: 0, y: -14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.985 }}
          transition={SPRING_DEFAULT}
          style={{
            margin: '12px 24px 0',
            maxWidth: 1140,
            alignSelf: 'center',
            width: 'calc(100% - 48px)',
          }}
        >
          <div
            className="parry-surface"
            role="status"
            style={{
              padding: '12px 16px',
              borderRadius: 14,
              borderColor: errorMsg ? 'var(--status-danger)' : 'var(--accent-border)',
              backgroundColor: 'var(--s)',
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.28)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 14,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: '1 1 280px' }}>
                <motion.div
                  animate={
                    busy && phase === 'verifying'
                      ? { scale: [1, 1.08, 1] }
                      : { scale: 1 }
                  }
                  transition={
                    busy && phase === 'verifying'
                      ? { repeat: Infinity, duration: 1.2, ease: 'easeInOut' }
                      : SPRING_FAST
                  }
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    backgroundColor: errorMsg
                      ? 'var(--status-danger-tonal)'
                      : phase === 'installing' && busy
                        ? 'var(--status-active-tonal)'
                        : 'var(--accent-tonal)',
                    border: `1px solid ${
                      errorMsg
                        ? 'var(--status-danger)'
                        : phase === 'installing' && busy
                          ? 'var(--status-active)'
                          : 'var(--accent-border)'
                    }`,
                    color: errorMsg
                      ? 'var(--status-danger)'
                      : phase === 'installing' && busy
                        ? 'var(--status-active)'
                        : 'var(--accent-text)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  {errorMsg ? (
                    <AlertCircle size={16} />
                  ) : !busy ? (
                    <Download size={16} />
                  ) : phase === 'downloading' ? (
                    <motion.span
                      animate={{ rotate: 360 }}
                      transition={{ repeat: Infinity, duration: 1.05, ease: 'linear' }}
                      style={{ display: 'inline-flex' }}
                    >
                      <RefreshCw size={16} />
                    </motion.span>
                  ) : (
                    <ShieldCheck size={16} />
                  )}
                </motion.div>

                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: 13.5, color: 'var(--ink)' }}>
                      {busy ? phaseLabel : `PARRY v${targetVersion} available`}
                    </strong>
                    <span
                      className={`parry-badge tabular ${
                        phase === 'installing' && busy
                          ? 'parry-badge-active'
                          : isRequired
                            ? 'parry-badge-warn'
                            : 'parry-badge-accent'
                      }`}
                      style={{ height: 20, fontSize: 11, padding: '0 8px' }}
                    >
                      {busy ? `${pct}%` : `v${targetVersion}`}
                    </span>
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: 'var(--ink-2)',
                      marginTop: 2,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      maxWidth: 640,
                    }}
                  >
                    {resolvedNotes}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                {!busy && (
                  <>
                    <motion.button
                      whileHover={{ y: -1, scale: 1.015 }}
                      whileTap={TAP_PRESS}
                      transition={SPRING_FAST}
                      type="button"
                      className="parry-btn parry-btn-primary"
                      style={{ height: 34, padding: '0 14px', fontSize: 12.5 }}
                      data-track-id="updater-install-now"
                      onClick={() => void handleInstall()}
                    >
                      <Download size={14} />
                      <span>{errorMsg ? 'Retry update' : 'Update & restart'}</span>
                    </motion.button>

                    <motion.button
                      whileTap={{ scale: 0.92 }}
                      transition={SPRING_FAST}
                      type="button"
                      className="parry-btn parry-btn-ghost"
                      style={{ width: 32, height: 32, padding: 0 }}
                      aria-label="Dismiss update banner"
                      onClick={onDismiss}
                    >
                      <X size={14} />
                    </motion.button>
                  </>
                )}

                {busy && (
                  <span className="tabular" style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink-2)' }}>
                    {phase === 'installing' ? 'Launching setup...' : `${pct}%`}
                  </span>
                )}
              </div>
            </div>

            {busy && (
              <div
                style={{
                  position: 'relative',
                  height: 7,
                  borderRadius: 9999,
                  backgroundColor: 'var(--s-low)',
                  border: '1px solid var(--hairline)',
                  overflow: 'hidden',
                }}
              >
                <motion.div
                  initial={{ width: '0%' }}
                  animate={{ width: `${Math.max(4, pct)}%` }}
                  transition={SPRING_FAST}
                  style={{
                    position: 'relative',
                    height: '100%',
                    borderRadius: 9999,
                    background:
                      phase === 'installing'
                        ? 'var(--status-active)'
                        : 'linear-gradient(90deg, var(--accent), #60A5FA)',
                    overflow: 'hidden',
                  }}
                >
                  <motion.div
                    animate={{ x: ['-100%', '240%'] }}
                    transition={{ repeat: Infinity, duration: 1.35, ease: 'easeInOut' }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '45%',
                      background:
                        'linear-gradient(90deg, transparent, rgba(255,255,255,0.42), transparent)',
                      transform: 'translateX(-100%)',
                    }}
                  />
                </motion.div>
              </div>
            )}

            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={SPRING_FAST}
                  style={{ overflow: 'hidden' }}
                >
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      backgroundColor: 'var(--status-danger-tonal)',
                      border: '1px solid var(--status-danger)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      flexWrap: 'wrap',
                      fontSize: 12,
                      color: 'var(--status-danger)',
                    }}
                  >
                    <span style={{ flex: '1 1 240px', lineHeight: 1.4 }}>{errorMsg}</span>
                    <a
                      href={manualInstallerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="parry-btn"
                      style={{ height: 28, padding: '0 10px', fontSize: 11.5, textDecoration: 'none' }}
                    >
                      <ExternalLink size={12} />
                      <span>Download installer</span>
                    </a>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
