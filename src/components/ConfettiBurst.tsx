import React, { useEffect, useRef } from 'react';

interface ConfettiBurstProps {
  triggerKey: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  vr: number;
  alpha: number;
}

const CONFETTI_COLORS = [
  '#ef4444', // Crimson
  '#f97316', // Orange
  '#f59e0b', // Amber
  '#10b981', // Emerald
  '#38bdf8', // Sky
  '#f43f5e', // Rose
];

export const ConfettiBurst: React.FC<ConfettiBurstProps> = ({ triggerKey }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (triggerKey <= 0 || typeof window === 'undefined') return;
    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const originLeftX = width * 0.28;
    const originRightX = width * 0.72;
    const originY = height * 0.3;

    const particles: Particle[] = [];
    const total = 110;
    for (let i = 0; i < total; i++) {
      const fromLeft = i % 2 === 0;
      const baseAngle = fromLeft ? -Math.PI * 0.34 : -Math.PI * 0.66;
      const spread = (Math.random() - 0.5) * 1.15;
      const speed = 5 + Math.random() * 9.5;

      particles.push({
        x: (fromLeft ? originLeftX : originRightX) + (Math.random() - 0.5) * 40,
        y: originY + (Math.random() - 0.5) * 24,
        vx: Math.cos(baseAngle + spread) * speed,
        vy: Math.sin(baseAngle + spread) * speed - 2.5,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        color:
          CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rotation: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.24,
        alpha: 1,
      });
    }

    let rafId = 0;
    const startTime = performance.now();
    const duration = 2700;

    const renderFrame = (now: number) => {
      const elapsed = now - startTime;
      const fadeProgress = Math.max(0, (elapsed - 1700) / (duration - 1700));
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.vx *= 0.985;
        p.vy += 0.27;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vr;
        p.alpha = Math.max(0, 1 - fadeProgress);

        if (p.alpha <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (elapsed < duration) {
        rafId = window.requestAnimationFrame(renderFrame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [triggerKey]);

  if (triggerKey <= 0) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
    />
  );
};
