import type React from 'react';
import { useEffect, useRef, useState } from 'react';

export function Reveal({
  children,
  delayMs = 0,
  className = '',
  style,
}: {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(() => {
    try {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.05 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [visible]);

  return (
    <div
      ref={ref}
      className={`parry-reveal ${className}`}
      data-visible={visible}
      style={{ transitionDelay: `${Math.min(240, delayMs)}ms`, ...style }}
    >
      {children}
    </div>
  );
}

export function onSpecularMove(ev: React.PointerEvent<HTMLElement>): void {
  const rect = ev.currentTarget.getBoundingClientRect();
  const x = ev.clientX - rect.left;
  const y = ev.clientY - rect.top;
  ev.currentTarget.style.setProperty('--mx', `${x}px`);
  ev.currentTarget.style.setProperty('--my', `${y}px`);
}
