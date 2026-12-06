import { useEffect, useState } from 'react';
import { IconExternal, ParryMark, createTranslator, type Locale } from '@parry/shared';
import { attachNativeWorkspace, listenCapsuleSync, type CapsuleStatePayload } from '../bridge';

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CapsuleView({ locale }: { locale: Locale }) {
  const t = createTranslator(locale);
  const [state, setState] = useState<CapsuleStatePayload>(() => ({
    active: true,
    title: t('difficultyDeepFocus'),
    remainingSec: 25 * 60,
    paused: false,
  }));

  useEffect(() => {
    let unlisten: (() => void) | null = null;
    void listenCapsuleSync((payload) => setState(payload)).then((fn) => {
      unlisten = fn;
    });
    return () => {
      unlisten?.();
    };
  }, []);

  return (
    <div
      data-tauri-drag-region
      style={{
        width: '100vw',
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        padding: '0 12px',
        borderRadius: 9999,
        backgroundColor: 'var(--s)',
        border: '1px solid var(--hairline-strong)',
        color: 'var(--ink)',
        userSelect: 'none',
        cursor: 'grab',
      }}
    >
      <div data-tauri-drag-region style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: 9999,
            backgroundColor: state.paused ? 'var(--status-warn)' : 'var(--status-active)',
            flexShrink: 0,
          }}
        />
        <ParryMark size={16} />
        <span
          data-tauri-drag-region
          className="tabular"
          style={{ fontSize: 14, fontWeight: 600, letterSpacing: '0.02em' }}
        >
          {formatClock(state.remainingSec)}
        </span>
        <span
          data-tauri-drag-region
          style={{
            fontSize: 12,
            color: 'var(--ink-2)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: 96,
          }}
        >
          {state.title}
        </span>
      </div>

      <button
        type="button"
        className="parry-btn parry-btn-tonal"
        onClick={() => void attachNativeWorkspace()}
        style={{ height: 30, padding: '0 10px', fontSize: 11.5 }}
      >
        <IconExternal size={13} />
        {t('openWorkspace')}
      </button>
    </div>
  );
}
