import { useEffect, useId, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion';
import { getLogoPoints, LOGO_H, LOGO_PATHS, LOGO_W } from './logoPoints';
import './ParticleLogoLoader.css';

export interface ParticleLogoLoaderProps {
  /** What is opening, e.g. "the curriculum". Announced to assistive tech. */
  label?: string;
  /** Real progress 0..1. Omit to use a simulated asymptotic progress. */
  progress?: number;
}

/** Extra space around the mark (svg units) where the unsettled cloud drifts. */
const PAD = 150;
const VIEW_W = LOGO_W + PAD * 2;
const VIEW_H = LOGO_H + PAD * 2;
const REPEL_RADIUS = 60;
const SHOW_DELAY_MS = 120;

/** Fast to ~70%, then crawl toward 95%. */
function simulatedProgress(ms: number): number {
  return 0.7 * (1 - Math.exp(-ms / 300)) + 0.25 * (1 - Math.exp(-ms / 4000));
}

export function readInk(): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
  return v || 'currentColor';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  rank: number;
  orbit: number;
  phase: number;
}

function useProgress(external: number | undefined, tickMs: number): number {
  const [simulated, setSimulated] = useState(0);
  useEffect(() => {
    if (external !== undefined) return;
    const start = performance.now();
    const id = window.setInterval(
      () => setSimulated(simulatedProgress(performance.now() - start)),
      tickMs,
    );
    return () => window.clearInterval(id);
  }, [external, tickMs]);
  return external ?? simulated;
}

function StaticLogo({ progress, clipId }: { progress: number; clipId: string }) {
  const h = LOGO_H * Math.min(1, Math.max(0, progress));
  return (
    <svg
      className="particle-logo-loader__canvas"
      viewBox={`0 0 ${LOGO_W} ${LOGO_H}`}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <rect x="0" y={LOGO_H - h} width={LOGO_W} height={h} />
        </clipPath>
      </defs>
      <g fill="var(--ink)" opacity="0.12">
        {LOGO_PATHS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
      <g fill="var(--ink)" clipPath={`url(#${clipId})`}>
        {LOGO_PATHS.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  );
}

/**
 * Site page loader. A cloud of particles swirls, then settles into the DevOpsMentor mark from the
 * bottom up; the settled fraction is the progress. The pointer repels particles (fine pointers).
 */
export function ParticleLogoLoader({ label = 'the page', progress }: ParticleLogoLoaderProps) {
  const reduced = usePrefersReducedMotion();
  const clipId = useId();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef(0);
  const [visible, setVisible] = useState(false);
  const value = useProgress(progress, reduced ? 120 : 100);
  useEffect(() => {
    progressRef.current = value;
  }, [value]);

  useEffect(() => {
    const t = window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (reduced) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const pts = getLogoPoints();
    const n = pts.length;
    const cx = VIEW_W / 2;
    const cy = VIEW_H / 2;
    const particles: Particle[] = pts.map((p, i) => {
      const a = Math.random() * Math.PI * 2;
      const r = 120 + Math.random() * 260;
      return {
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r * 0.7,
        vx: 0,
        vy: 0,
        tx: p.x + PAD,
        ty: p.y + PAD,
        rank: i / n,
        orbit: 140 + Math.random() * 220,
        phase: Math.random() * Math.PI * 2,
      };
    });

    let ink = readInk();
    let scale = 1;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      scale = (w * dpr) / VIEW_W;
      ink = readInk();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const pointer = { x: -1e4, y: -1e4 };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * VIEW_W;
      pointer.y = ((e.clientY - rect.top) / rect.height) * VIEW_H;
    };
    const onLeave = () => {
      pointer.x = pointer.y = -1e4;
    };
    if (finePointer) {
      window.addEventListener('pointermove', onMove, { passive: true });
      document.addEventListener('pointerleave', onLeave);
    }

    const ghost = LOGO_PATHS.map((d) => new Path2D(d));
    let raf = 0;
    let last = performance.now();
    let doneAt = 0;

    const frame = (now: number) => {
      const dt = Math.min(2, (now - last) / 16.667);
      last = now;
      const p = progressRef.current;
      if (p >= 0.999 && !doneAt) doneAt = now;
      const pulse = doneAt ? Math.max(0, 1 - (now - doneAt) / 500) : 0;
      // Repel radius is measured in on-screen CSS px.
      const repel = REPEL_RADIUS / (scale / dpr);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.fillStyle = ink;

      ctx.globalAlpha = 0.1;
      ctx.save();
      ctx.translate(PAD, PAD);
      for (const g of ghost) ctx.fill(g);
      ctx.restore();

      const radius = (1.3 + pulse * 1.2) / (scale / dpr);
      const t = now / 1000;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      for (const q of particles) {
        const settled = q.rank <= p;
        let ax = 0;
        let ay = 0;
        if (settled) {
          ax = (q.tx - q.x) * 0.07;
          ay = (q.ty - q.y) * 0.07;
        } else {
          // Loose cloud above the fill line, swirling around the mark centre.
          const fillY = PAD + LOGO_H * (1 - p);
          const ang = q.phase + t * (0.5 + (q.orbit % 7) * 0.05);
          const gx = cx + Math.cos(ang) * q.orbit * 1.3;
          const gy = Math.min(cy + Math.sin(ang) * q.orbit * 0.55, fillY - 10);
          ax = (gx - q.x) * 0.012;
          ay = (gy - q.y) * 0.012;
        }
        if (finePointer) {
          const dx = q.x - pointer.x;
          const dy = q.y - pointer.y;
          const d = Math.hypot(dx, dy);
          if (d < repel && d > 0.01) {
            const f = (1 - d / repel) * 7;
            ax += (dx / d) * f;
            ay += (dy / d) * f;
          }
        }
        q.vx = (q.vx + ax * dt) * (settled ? 0.8 : 0.92);
        q.vy = (q.vy + ay * dt) * (settled ? 0.8 : 0.92);
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        ctx.moveTo(q.x + radius, q.y);
        ctx.arc(q.x, q.y, radius, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    start();

    return () => {
      stop();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [reduced]);

  const pct = Math.round(value * 100);

  return (
    <div
      className="particle-logo-loader"
      data-visible={visible || undefined}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading {label}</span>
      <span
        className="sr-only"
        role="progressbar"
        aria-label={`Loading ${label}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
      />
      {reduced ? (
        <StaticLogo progress={value} clipId={clipId} />
      ) : (
        <canvas ref={canvasRef} className="particle-logo-loader__canvas" aria-hidden="true" />
      )}
    </div>
  );
}
