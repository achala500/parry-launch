import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ExternalLink } from 'lucide-react';
import {
  ParryMark,
  SPRING_DEFAULT,
  SPRING_FAST,
  TAP_PRESS,
  createTranslator,
  type Locale,
} from '@parry/shared';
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
    <motion.div
      data-tauri-drag-region
      initial={{ opacity: 0, scale: 0.94, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      whileHover={{ scale: 1.015 }}
      transition={SPRING_DEFAULT}
      style={{
        position: 'relative',
        overflow: 'hidden',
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
      {/* Subtle bottom live pulse hairline */}
      <motion.div
        animate={{
          opacity: state.paused ? 0.35 : [0.4, 0.95, 0.4],
          x: state.paused ? '0%' : ['-30%', '130%'],
        }}
        transition={
          state.paused
            ? SPRING_FAST
            : { repeat: Infinity, duration: 2.8, ease: 'easeInOut' }
        }
        style={{
          position: 'absolute',
          left: 0,
          bottom: 0,
          width: '42%',
          height: 2,
          borderRadius: 9999,
          background: state.paused
            ? 'var(--status-warn)'
            : 'linear-gradient(90deg, transparent, var(--status-active), transparent)',
          pointerEvents: 'none',
        }}
      />

      <div data-tauri-drag-region style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
        <motion.span
          animate={{
            scale: state.paused ? 1 : [1, 1.45, 1],
            opacity: state.paused ? 0.75 : [0.8, 1, 0.8],
          }}
          transition={
            state.paused
              ? SPRING_FAST
              : { repeat: Infinity, duration: 1.9, ease: 'easeInOut' }
          }
          style={{
            width: 8,
            height: 8,
            borderRadius: 9999,
            backgroundColor: state.paused ? 'var(--status-warn)' : 'var(--status-active)',
            flexShrink: 0,
          }}
        />
        <motion.span
          animate={{ rotate: state.paused ? 0 : [0, 5, -5, 0] }}
          transition={{ repeat: Infinity, duration: 5, ease: 'easeInOut' }}
          style={{ display: 'inline-flex', color: 'var(--accent)' }}
        >
          <ParryMark size={16} />
        </motion.span>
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

      <motion.button
        whileHover={{ scale: 1.04 }}
        whileTap={TAP_PRESS}
        transition={SPRING_FAST}
        type="button"
        className="parry-btn parry-btn-tonal"
        onClick={() => void attachNativeWorkspace()}
        style={{ height: 30, padding: '0 10px', fontSize: 11.5 }}
      >
        <ExternalLink size={13} />
        <span>{t('openWorkspace')}</span>
      </motion.button>
    </motion.div>
  );
}
