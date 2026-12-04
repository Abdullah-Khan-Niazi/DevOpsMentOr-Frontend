import { useEffect, useRef } from 'react';
import './Starfield.css';

export interface StarfieldProps {
  /** Multiplier on the base density of one star per 2500 px². */
  density?: number;
  /** Parallax, repel and shooting stars follow the pointer (fine pointers only). */
  interactive?: boolean;
  className?: string;
}

interface Star {
  x: number;
  y: number;
  /** Displacement from repel, eased back to 0. */
  dx: number;
  dy: number;
  layer: number;
  size: number;
  alpha: number;
  phase: number;
  speed: number;
  vx: number;
  vy: number;
  /** +1 or -1: the shared shimmer brightens one group while it dims the other. */
  sign: number;
}

interface Shooter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

const LAYERS = [
  { size: [0.5, 0.9], alpha: [0.25, 0.55], depth: 0.35 },
  { size: [0.8, 1.3], alpha: [0.4, 0.75], depth: 0.65 },
  { size: [1.2, 1.8], alpha: [0.6, 0.95], depth: 1 },
] as const;
const MAX_PARALLAX = 12;
const REPEL_RADIUS = 120;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/**
 * Starfield: a DPR-aware canvas of twinkling, slowly drifting stars in three depth layers.
 * Pointer events are read from the parent element, so the canvas itself stays inert.
 * The loop pauses offscreen and while the document is hidden; under reduced motion it
 * paints one static frame.
 */
export function Starfield({ density = 1, interactive = true, className }: StarfieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !host || !ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const pointerOn = interactive && fine && !reduced;

    const color = getComputedStyle(host).getPropertyValue('--pearl-100').trim() || 'white';
    let w = 0;
    let h = 0;
    let stars: Star[] = [];
    let shooter: Shooter | null = null;
    let nextShot = performance.now() + rand(8000, 15000);
    let raf = 0;
    let visible = true;
    let lastT = 0;
    // Pointer position relative to the canvas, and eased parallax offset (-1..1).
    let px = -9999;
    let py = -9999;
    let tx = 0;
    let ty = 0;
    let ox = 0;
    let oy = 0;

    const build = () => {
      const count = Math.round(((w * h) / 2500) * density);
      stars = Array.from({ length: count }, () => {
        const layer = Math.min(2, Math.floor(Math.random() * 3));
        const L = LAYERS[layer];
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          dx: 0,
          dy: 0,
          layer,
          size: rand(L.size[0], L.size[1]),
          alpha: rand(L.alpha[0], L.alpha[1]),
          phase: rand(0, Math.PI * 2),
          speed: rand(0.4, 1.4),
          vx: rand(6, 16) * L.depth,
          vy: rand(-2, 2) * L.depth,
          sign: Math.random() < 0.5 ? 1 : -1,
        };
      });
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      build();
      draw(performance.now(), 0);
    };

    const draw = (now: number, dt: number) => {
      ctx.clearRect(0, 0, w, h);
      const t = now / 1000;
      ox += (tx - ox) * Math.min(1, dt * 4);
      oy += (ty - oy) * Math.min(1, dt * 4);

      for (const s of stars) {
        const depth = LAYERS[s.layer].depth;
        if (!reduced) {
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.x > w + 2) s.x = -2;
          if (s.y > h + 2) s.y = -2;
          else if (s.y < -2) s.y = h + 2;
        }
        // Repel from the cursor, then ease back.
        let boost = 0;
        if (pointerOn) {
          const sx = s.x + s.dx - ox * MAX_PARALLAX * depth;
          const sy = s.y + s.dy - oy * MAX_PARALLAX * depth;
          const ddx = sx - px;
          const ddy = sy - py;
          const dist = Math.hypot(ddx, ddy);
          if (dist < REPEL_RADIUS && dist > 0.01) {
            const f = (1 - dist / REPEL_RADIUS) ** 2;
            s.dx += (ddx / dist) * f * 40 * dt * 6;
            s.dy += (ddy / dist) * f * 40 * dt * 6;
            boost = f;
          }
          const ease = Math.min(1, dt * 2.5);
          s.dx -= s.dx * ease;
          s.dy -= s.dy * ease;
        }
        // Inverted shimmer: a slow shared wave lifts one group of stars while it dims the other,
        // plus each star's own faster flicker.
        const twinkle = reduced
          ? 1
          : 0.6 +
            0.28 * s.sign * Math.sin(t * 0.7 + s.layer) +
            0.12 * Math.sin(t * s.speed * 2.2 + s.phase);
        const a = Math.min(1, s.alpha * twinkle + boost * 0.5);
        const x = s.x + s.dx - ox * MAX_PARALLAX * depth * (reduced ? 0 : 1);
        const y = s.y + s.dy - oy * MAX_PARALLAX * depth * (reduced ? 0 : 1);
        ctx.globalAlpha = a;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, s.size * (1 + boost * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }

      if (shooter) {
        const sh = shooter;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.life -= dt;
        const grad = ctx.createLinearGradient(sh.x, sh.y, sh.x - sh.vx * 0.12, sh.y - sh.vy * 0.12);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'transparent');
        ctx.globalAlpha = Math.max(0, Math.min(1, sh.life / 0.4));
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(sh.x - sh.vx * 0.12, sh.y - sh.vy * 0.12);
        ctx.stroke();
        if (sh.life <= 0 || sh.x > w + 50 || sh.y > h + 50) shooter = null;
      } else if (pointerOn && now > nextShot) {
        shooter = {
          x: rand(0, w * 0.6),
          y: rand(0, h * 0.35),
          vx: rand(500, 700),
          vy: rand(180, 280),
          life: 1.2,
        };
        nextShot = now + rand(8000, 15000);
      }
      ctx.globalAlpha = 1;
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0.016);
      lastT = now;
      draw(now, dt);
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const start = () => {
      if (reduced || raf || !visible || document.hidden) return;
      lastT = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      px = e.clientX - rect.left;
      py = e.clientY - rect.top;
      tx = Math.max(-1, Math.min(1, (px / rect.width) * 2 - 1));
      ty = Math.max(-1, Math.min(1, (py / rect.height) * 2 - 1));
    };
    const onLeave = () => {
      px = py = -9999;
      tx = ty = 0;
    };
    const onVisibility = () => (document.hidden ? stop() : start());

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(host);
    document.addEventListener('visibilitychange', onVisibility);
    if (pointerOn) {
      host.addEventListener('pointermove', onMove, { passive: true });
      host.addEventListener('pointerleave', onLeave);
    }
    resize();
    start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
    };
  }, [density, interactive]);

  return (
    <canvas
      ref={canvasRef}
      className={className ? `starfield ${className}` : 'starfield'}
      aria-hidden="true"
    />
  );
}
