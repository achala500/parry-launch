import { useCallback, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';

export const SPRING_FAST = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 38,
  mass: 0.7,
};

export const SPRING_DEFAULT = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 32,
  mass: 0.9,
};

export const SPRING_SLOW = {
  type: 'spring' as const,
  stiffness: 200,
  damping: 28,
  mass: 1.1,
};

export const EASE_FAST = {
  duration: 0.16,
  ease: [0.2, 0, 0, 1] as const,
};

export const EASE_DEFAULT = {
  duration: 0.24,
  ease: [0.22, 1, 0.36, 1] as const,
};

function canAnimateFinePointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return fine && !reduced;
}

export function useMagneticPull<T extends HTMLElement = HTMLButtonElement>(maxPx = 5) {
  const ref = useRef<T | null>(null);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const onPointerMove = useCallback(
    (e: PointerEvent<T>) => {
      if (!canAnimateFinePointer()) return;
      const el = ref.current ?? e.currentTarget;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      setOffset({
        x: Math.max(-maxPx, Math.min(maxPx, nx * maxPx)),
        y: Math.max(-maxPx, Math.min(maxPx, ny * maxPx)),
      });
    },
    [maxPx],
  );

  const onPointerLeave = useCallback(() => {
    setOffset({ x: 0, y: 0 });
  }, []);

  const style: CSSProperties = {
    transform: `translate3d(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px, 0)`,
    transition:
      offset.x === 0 && offset.y === 0
        ? 'transform 320ms cubic-bezier(0.34, 1.45, 0.64, 1)'
        : 'transform 110ms cubic-bezier(0.2, 0, 0, 1)',
    willChange: 'transform',
  };

  return { ref, style, onPointerMove, onPointerLeave };
}
