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

const PARTICLE_SEEDS = Array.from({ length: 16 }, (_, idx) => {
  const phi = (1 + Math.sqrt(5)) / 2;
  const angle = (idx * Math.PI * 2) / phi;
  const radiusFactor = 0.34 + ((idx * 0.6180339887) % 1) * 0.56;
  const speed = 0.25 + (idx % 5) * 0.09;
  const dotSize = 1.2 + (idx % 3) * 0.65;
  return { angle, radiusFactor, speed, dotSize, idx };
});

function resolveTierColor(active: boolean, paused: boolean, difficulty: SessionDifficulty): {
  primary: string;
  secondary: string;
  particle: string;
} {
  if (paused) {
    return {
      primary: 'rgba(245, 158, 11, 0.92)',
      secondary: 'rgba(245, 158, 11, 0.24)',
      particle: 'rgba(251, 191, 36, 0.65)',
    };
  }
  if (!active) {
    return {
      primary: 'rgba(59, 130, 246, 0.88)',
      secondary: 'rgba(59, 130, 246, 0.20)',
      particle: 'rgba(147, 197, 253, 0.52)',
    };
  }
  if (difficulty === 'deep_focus') {
    return {
      primary: 'rgba(16, 185, 129, 0.94)',
      secondary: 'rgba(59, 130, 246, 0.22)',
      particle: 'rgba(110, 231, 183, 0.72)',
    };
  }
  if (difficulty === 'timeout') {
    return {
      primary: 'rgba(245, 158, 11, 0.90)',
      secondary: 'rgba(59, 130, 246, 0.20)',
      particle: 'rgba(252, 211, 77, 0.68)',
    };
  }
  return {
    primary: 'rgba(59, 130, 246, 0.92)',
    secondary: 'rgba(16, 185, 129, 0.22)',
    particle: 'rgba(147, 197, 253, 0.68)',
  };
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

      const { primary, secondary, particle } = resolveTierColor(cur.active, cur.paused, cur.difficulty);

      // Ambient refractive aura
      const speedMult = cur.active && !cur.paused ? 1.35 : 0.65;
      const breathe = reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(t * speedMult);
      const glowRadius = radius * (1.14 + breathe * 0.1);
      const glow = ctx.createRadialGradient(
        cx + ptr.x * 12,
        cy - radius * 0.22 + ptr.y * 12,
        radius * 0.1,
        cx,
        cy,
        glowRadius,
      );
      glow.addColorStop(0, secondary);
      glow.addColorStop(0.55, isLight ? 'rgba(15, 23, 42, 0.06)' : 'rgba(255, 255, 255, 0.04)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Core obsidian lens disc
      const lensGrad = ctx.createRadialGradient(
        cx - radius * 0.25 + ptr.x * 14,
        cy - radius * 0.28 + ptr.y * 14,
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

      // Orbital particles suspended inside optical core
      for (const seed of PARTICLE_SEEDS) {
        const angularVel = (reducedMotion ? 0 : t * seed.speed * speedMult) + cur.scrollProgress * 2.1;
        const theta = seed.angle + angularVel;
        const rOrbit = radius * seed.radiusFactor;
        const px = cx + ptr.x * (6 + (seed.idx % 3) * 2) + Math.cos(theta) * rOrbit;
        const py = cy + ptr.y * (6 + (seed.idx % 3) * 2) + Math.sin(theta) * rOrbit;
        const pulse = reducedMotion ? 0.8 : 0.45 + 0.55 * Math.sin(t * 1.4 + seed.idx);
        ctx.fillStyle = particle;
        ctx.globalAlpha = pulse * (cur.active ? 0.9 : 0.55);
        ctx.beginPath();
        ctx.arc(px, py, seed.dotSize, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Counter-rotating concentric crystal rings
      const rotBase =
        (reducedMotion ? 0 : t * (cur.active && !cur.paused ? 0.24 : 0.09)) +
        cur.scrollProgress * 1.6 +
        ptr.x * 0.18;

      const drawPolygon = (
        sides: number,
        r: number,
        angleOffset: number,
        stroke: string,
        lineWidth: number,
        parallaxWeight: number,
      ) => {
        ctx.beginPath();
        for (let i = 0; i < sides; i += 1) {
          const theta = angleOffset + (i * Math.PI * 2) / sides;
          const x = cx + ptr.x * parallaxWeight + Math.cos(theta) * r;
          const y = cy + ptr.y * parallaxWeight + Math.sin(theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      };

      const hairline = isLight ? 'rgba(15, 23, 42, 0.18)' : 'rgba(255, 255, 255, 0.18)';
      const softLine = isLight ? 'rgba(15, 23, 42, 0.09)' : 'rgba(255, 255, 255, 0.09)';

      drawPolygon(8, radius * 0.86, rotBase, hairline, 1, 3.5);
      drawPolygon(6, radius * 0.68, -rotBase * 1.35 + ptr.y * 0.14, softLine, 1.1, 5.5);
      drawPolygon(4, radius * 0.48, rotBase * 1.65 + Math.PI / 4, primary, cur.active ? 1.55 : 1.2, 8);
      drawPolygon(3, radius * 0.28, -rotBase * 2.1, hairline, 1, 10);

      // Dual caustic specular rim arcs sweeping smoothly around outer orbit
      const arcShift = reducedMotion ? 0 : t * (cur.active && !cur.paused ? 0.45 : 0.16);
      const arcSpan = Math.max(0.45, Math.min(1, cur.progress || 0.34)) * Math.PI * 1.15;
      ctx.strokeStyle = primary;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.95, -Math.PI * 0.72 + arcShift + ptr.x * 0.2, -Math.PI * 0.72 + arcShift + arcSpan);
      ctx.stroke();

      ctx.strokeStyle = hairline;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 1.04, Math.PI * 0.35 - arcShift * 0.7, Math.PI * 0.85 - arcShift * 0.7);
      ctx.stroke();

      // Specular outer rim
      ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.15)' : 'rgba(255, 255, 255, 0.15)';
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
