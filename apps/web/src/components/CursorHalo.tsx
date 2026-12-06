import { useEffect, useRef } from 'react';
import gsap from 'gsap';

export function CursorHalo() {
  const pillRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced) return;

    const pill = pillRef.current;
    const labelEl = labelRef.current;
    if (!pill || !labelEl) return;

    const pos = { x: -120, y: -120, tx: -120, ty: -120, active: false, labeled: false };

    const onMove = (e: PointerEvent) => {
      pos.tx = e.clientX;
      pos.ty = e.clientY;
      pos.active = true;

      const target = (e.target as HTMLElement | null)?.closest?.('[data-cursor]') as HTMLElement | null;
      const nextLabel = target?.getAttribute('data-cursor')?.trim() || '';
      if (nextLabel) {
        if (labelEl.textContent !== nextLabel) labelEl.textContent = nextLabel;
        pos.labeled = true;
        pill.setAttribute('data-labeled', 'true');
      } else {
        if (labelEl.textContent) labelEl.textContent = '';
        pos.labeled = false;
        pill.setAttribute('data-labeled', 'false');
      }
    };

    const onLeave = () => {
      pos.active = false;
      pill.style.opacity = '0';
    };

    const tick = () => {
      pos.x += (pos.tx - pos.x) * 0.18;
      pos.y += (pos.ty - pos.y) * 0.18;
      if (pos.active) {
        pill.style.opacity = pos.labeled ? '1' : '0.45';
        pill.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    gsap.ticker.add(tick);

    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <div
      ref={pillRef}
      aria-hidden="true"
      data-labeled="false"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 90,
        pointerEvents: 'none',
        opacity: 0,
        minWidth: 16,
        minHeight: 16,
        borderRadius: 9999,
        border: '1px solid var(--accent-border)',
        backgroundColor: 'var(--s-low)',
        color: 'var(--ink)',
        fontSize: 11.5,
        fontWeight: 600,
        padding: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'opacity 180ms ease, padding 160ms ease, background-color 160ms ease',
        willChange: 'transform, opacity',
      }}
    >
      <style>{`
        [data-labeled='true'] {
          padding: 5px 12px !important;
          background-color: var(--s) !important;
          border-color: var(--accent) !important;
        }
      `}</style>
      <span ref={labelRef} className="tabular" />
    </div>
  );
}
