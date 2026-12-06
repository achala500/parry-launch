import { useEffect, useRef } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import type { SessionDifficulty } from '../types';

export interface OpticalPrismCanvasProps {
  size?: number;
  active?: boolean;
  paused?: boolean;
  difficulty?: SessionDifficulty;
  progress?: number;
  scrollProgress?: number;
  interactive?: boolean;
  className?: string;
  style?: CSSProperties;
}

function resolveTierColor(active: boolean, paused: boolean, difficulty: SessionDifficulty): {
  primary: string;
  secondary: string;
} {
  if (paused) {
    return { primary: 'rgba(245, 158, 11, 0.92)', secondary: 'rgba(245, 158, 11, 0.24)' };
  }
  if (!active) {
    return { primary: 'rgba(59, 130, 246, 0.88)', secondary: 'rgba(59, 130, 246, 0.20)' };
  }
  if (difficulty === 'deep_focus') {
    return { primary: 'rgba(16, 185, 129, 0.94)', secondary: 'rgba(59, 130, 246, 0.22)' };
  }
  if (difficulty === 'timeout') {
    return { primary: 'rgba(245, 158, 11, 0.90)', secondary: 'rgba(59, 130, 246, 0.20)' };
  }
  return { primary: 'rgba(59, 130, 246, 0.92)', secondary: 'rgba(16, 185, 129, 0.22)' };
}

export function OpticalPrismCanvas({
  size = 280,
  active = false,
  paused = false,
  difficulty = 'timeout',
  progress = 0,
  scrollProgress = 0,
  interactive = false,
  className,
  style,
}: OpticalPrismCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; tx: number; ty: number }>({
    x: 0,
    y: 0,
    tx: 0,
    ty: 0,
  });
  const propsRef = useRef({ size, active, paused, difficulty, progress, scrollProgress, interactive });
  propsRef.current = { size, active, paused, difficulty, progress, scrollProgress, interactive };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const pxSize = Math.round(size * dpr);
    canvas.width = pxSize;
    canvas.height = pxSize;

    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = (nowMs: number) => {
      const cur = propsRef.current;
      const w = cur.size;
      const h = cur.size;
      const cx = w / 2;
      const cy = h / 2;
      const radius = w * 0.37;

      const t = (nowMs - startMs) * 0.001;
      const ptr = pointerRef.current;
      ptr.x += (ptr.tx - ptr.x) * 0.1;
      ptr.y += (ptr.ty - ptr.y) * 0.1;

      const isLight =
        typeof document !== 'undefined' &&
        document.documentElement.getAttribute('data-theme') === 'light';

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const { primary, secondary } = resolveTierColor(cur.active, cur.paused, cur.difficulty);

      // Ambient refractive glow inside obsidian sphere
      const breathe = reducedMotion
        ? 0.5
        : 0.5 + 0.5 * Math.sin(t * (cur.active && !cur.paused ? 1.15 : 0.65));
      const glowRadius = radius * (1.12 + breathe * 0.08);
      const glow = ctx.createRadialGradient(
        cx + ptr.x * 10,
        cy - radius * 0.22 + ptr.y * 10,
        radius * 0.12,
        cx,
        cy,
        glowRadius,
      );
      glow.addColorStop(0, secondary);
      glow.addColorStop(0.55, isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.03)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Core obsidian lens disc
      const lensGrad = ctx.createRadialGradient(
        cx - radius * 0.25 + ptr.x * 12,
        cy - radius * 0.28 + ptr.y * 12,
        radius * 0.08,
        cx,
        cy,
        radius,
      );
      if (isLight) {
        lensGrad.addColorStop(0, '#ffffff');
        lensGrad.addColorStop(0.65, '#eef1f6');
        lensGrad.addColorStop(1, '#dce1eb');
      } else {
        lensGrad.addColorStop(0, '#222734');
        lensGrad.addColorStop(0.58, '#12151c');
        lensGrad.addColorStop(1, '#090a0d');
      }
      ctx.fillStyle = lensGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Concentric faceted obsidian octagon + inner diamond prisms
      const rotBase =
        (reducedMotion ? 0 : t * (cur.active && !cur.paused ? 0.18 : 0.07)) +
        cur.scrollProgress * 1.4 +
        ptr.x * 0.16;

      const drawPolygon = (
        sides: number,
        r: number,
        angleOffset: number,
        stroke: string,
        lineWidth: number,
      ) => {
        ctx.beginPath();
        for (let i = 0; i < sides; i += 1) {
          const theta = angleOffset + (i * Math.PI * 2) / sides;
          const x = cx + ptr.x * 4 + Math.cos(theta) * r;
          const y = cy + ptr.y * 4 + Math.sin(theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      };

      const hairline = isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(255, 255, 255, 0.16)';
      const softLine = isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(255, 255, 255, 0.07)';

      drawPolygon(8, radius * 0.84, rotBase, hairline, 1);
      drawPolygon(6, radius * 0.64, -rotBase * 1.25 + ptr.y * 0.12, softLine, 1);
      drawPolygon(4, radius * 0.42, rotBase * 1.6 + Math.PI / 4, primary, cur.active ? 1.5 : 1.15);

      // Caustic diagonal refraction hairline
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      const arcStart = -Math.PI * 0.72 + ptr.x * 0.25;
      const span = Math.max(0.45, Math.min(1, cur.progress || 0.28)) * Math.PI * 1.4;
      ctx.arc(cx, cy, radius * 0.94, arcStart, arcStart + span);
      ctx.stroke();

      // Specular outer rim
      ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();

      if (!reducedMotion && !document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());

    const handleVisibility = () => {
      if (!document.hidden && !reducedMotion) {
        window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [size]);

  const handlePointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointerRef.current.tx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerRef.current.ty = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  };

  const handlePointerLeave = () => {
    pointerRef.current.tx = 0;
    pointerRef.current.ty = 0;
  };

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      aria-hidden="true"
      className={className}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{
        width: size,
        height: size,
        display: 'block',
        pointerEvents: interactive ? 'auto' : 'none',
        ...style,
      }}
    />
  );
}
