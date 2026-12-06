import { useCallback, useEffect, useRef, useState } from 'react';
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

export const PAGE_VARIANTS = {
  initial: { opacity: 0, y: 14, scale: 0.992 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -10, scale: 0.994 },
};

export const STAGGER_CONTAINER = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.02,
    },
  },
};

export const STAGGER_ITEM = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: SPRING_DEFAULT,
  },
};

export const HOVER_LIFT = { y: -3, scale: 1.008 };
export const TAP_PRESS = { scale: 0.972 };

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function canAnimateFinePointer(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  return fine && !prefersReducedMotion();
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

export function useAnimatedNumber(target: number, durationMs = 520): number {
  const [value, setValue] = useState<number>(() => (Number.isFinite(target) ? target : 0));
  const currentRef = useRef<number>(Number.isFinite(target) ? target : 0);

  useEffect(() => {
    const safeTarget = Number.isFinite(target) ? target : 0;
    if (prefersReducedMotion() || durationMs <= 0) {
      currentRef.current = safeTarget;
      setValue(safeTarget);
      return;
    }

    const startVal = currentRef.current;
    const delta = safeTarget - startVal;
    if (Math.abs(delta) < 0.001) {
      currentRef.current = safeTarget;
      setValue(safeTarget);
      return;
    }

    let rafId = 0;
    const startTs = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTs;
      const p = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      const next = startVal + delta * eased;
      currentRef.current = next;
      setValue(next);
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = safeTarget;
        setValue(safeTarget);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return value;
}
