import { useLayoutEffect, type RefObject } from 'react';
import { whenBooted } from '@/shared/components/ParticleLogoLoader';

/**
 * Morph-particle entrance: as each matched element scrolls into view, a cloud of particles drifts in
 * and settles into the element's shape, the element resolves out of them, and the particles fade.
 *
 * - Images: particles are sampled from the image's own pixels (position + colour), so the cloud
 *   literally assembles the picture.
 * - Other elements: particles fill the element's rounded box in its background colour (or its text
 *   colour when the background is transparent).
 *
 * One fixed, pointer-transparent canvas serves every reveal on the page and only runs while a
 * reveal is in flight. Elements are hidden via `data-preveal="pending"` (see globals.css) only once
 * this hook has marked them, so nothing is hidden without JavaScript or under reduced motion.
 */

interface Particle {
  /** Target, relative to the element's top-left. */
  tx: number;
  ty: number;
  /** Start, relative to the element's top-left. */
  sx: number;
  sy: number;
  color: string;
  delay: number;
  size: number;
}

interface Job {
  el: HTMLElement;
  particles: Particle[];
  start: number;
  shown: boolean;
}

/** Each particle's flight time, and the spread of start delays (top-to-bottom wave plus jitter). */
const FLIGHT_MS = 700;
const WAVE_MS = 200;
const JITTER_MS = 220;
/** When the element itself starts to resolve, and how long the particles take to fade after. */
const SHOW_AT_MS = 620;
const FADE_MS = 460;
const END_MS = SHOW_AT_MS + 240 + FADE_MS;
const MAX_IMAGE_PARTICLES = 1400;
const MAX_BOX_PARTICLES = 700;

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);

function alphaOf(color: string): number {
  // Computed colours serialise as rgb()/rgba(), oklch(... / a) or color(srgb ... / a).
  if (color === 'transparent') return 0;
  const slash = color.match(/\/\s*([\d.]+)(%?)\s*\)/);
  if (slash) return Number(slash[1]) / (slash[2] ? 100 : 1);
  const m = color.match(/rgba?\(([^)]+)\)/);
  if (!m) return 1;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean);
  return parts.length >= 4 ? Number(parts[3]) : 1;
}

function scatter(p: Omit<Particle, 'sx' | 'sy' | 'delay'>, w: number, h: number): Particle {
  // A loose cloud around the element, biased below so the shape seems to rise into place.
  const sx = w / 2 + (Math.random() - 0.5) * w * 1.5;
  const sy = h / 2 + (Math.random() - 0.5) * h * 1.3 + h * 0.3;
  const delay = (p.ty / Math.max(1, h)) * WAVE_MS + Math.random() * JITTER_MS;
  return { ...p, sx, sy, delay };
}

function sampleImage(img: HTMLImageElement, w: number, h: number): Particle[] | null {
  if (!img.complete || img.naturalWidth === 0) return null;
  const step = Math.max(3, Math.sqrt((w * h) / MAX_IMAGE_PARTICLES));
  const cw = Math.max(1, Math.round(w / step));
  const ch = Math.max(1, Math.round(h / step));
  const off = document.createElement('canvas');
  off.width = cw;
  off.height = ch;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(img, 0, 0, cw, ch);
    const data = ctx.getImageData(0, 0, cw, ch).data;
    const out: Particle[] = [];
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const k = (y * cw + x) * 4;
        const a = data[k + 3];
        if (a < 60) continue;
        out.push(
          scatter(
            {
              tx: (x + 0.5) * (w / cw),
              ty: (y + 0.5) * (h / ch),
              color: `rgba(${data[k]},${data[k + 1]},${data[k + 2]},${(a / 255).toFixed(2)})`,
              size: Math.max(1.5, step * 0.62),
            },
            w,
            h,
          ),
        );
      }
    }
    return out.length ? out : null;
  } catch {
    // Cross-origin pixels cannot be read: fall back to the box shape.
    return null;
  }
}

function sampleBox(el: HTMLElement, w: number, h: number): Particle[] {
  const cs = getComputedStyle(el);
  const bg = cs.backgroundColor;
  const filled = alphaOf(bg) >= 0.3;
  const color = filled ? bg : cs.color;
  const radius = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, w / 2, h / 2);
  const step = Math.max(5, Math.sqrt((w * h) / MAX_BOX_PARTICLES));
  const size = filled ? Math.max(2, step * 0.45) : 1.6;
  const out: Particle[] = [];
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      // Skip the cut-off corners of a rounded box.
      const cx = x < radius ? radius : x > w - radius ? w - radius : x;
      const cy = y < radius ? radius : y > h - radius ? h - radius : y;
      if ((x - cx) ** 2 + (y - cy) ** 2 > radius * radius) continue;
      out.push(scatter({ tx: x, ty: y, color, size }, w, h));
    }
  }
  return out;
}

let layer: HTMLCanvasElement | null = null;
let layerUsers = 0;
const jobs = new Set<Job>();
let raf = 0;

function ensureLayer(): HTMLCanvasElement {
  if (!layer) {
    layer = document.createElement('canvas');
    layer.className = 'preveal-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
  return layer;
}

function frame(now: number) {
  raf = 0;
  const canvas = layer;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, vw, vh);

  for (const job of jobs) {
    const t = now - job.start;
    if (!job.shown && t >= SHOW_AT_MS) {
      job.shown = true;
      job.el.dataset.preveal = 'in';
    }
    if (t >= END_MS) {
      jobs.delete(job);
      const el = job.el;
      window.setTimeout(() => {
        if (el.dataset.preveal === 'in') delete el.dataset.preveal;
      }, 600);
      continue;
    }
    const rect = job.el.getBoundingClientRect();
    if (rect.bottom < -200 || rect.top > vh + 200) continue;
    const fade = 1 - clamp01((t - SHOW_AT_MS - 240) / FADE_MS);
    for (const p of job.particles) {
      const k = clamp01((t - p.delay) / FLIGHT_MS);
      if (k <= 0) continue;
      const e = easeOutCubic(k);
      const x = rect.left + p.sx + (p.tx - p.sx) * e;
      const y = rect.top + p.sy + (p.ty - p.sy) * e;
      ctx.globalAlpha = Math.min(1, k * 2.5) * fade;
      ctx.fillStyle = p.color;
      const s = p.size * (1.6 - 0.6 * e);
      ctx.fillRect(x - s / 2, y - s / 2, s, s);
    }
  }
  ctx.globalAlpha = 1;
  if (jobs.size) raf = requestAnimationFrame(frame);
  else ctx.clearRect(0, 0, vw, vh);
}

function run(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const w = rect.width;
  const h = rect.height;
  if (w < 2 || h < 2) {
    el.dataset.preveal = 'in';
    return;
  }
  const particles =
    (el instanceof HTMLImageElement ? sampleImage(el, w, h) : null) ?? sampleBox(el, w, h);
  ensureLayer();
  jobs.add({ el, particles, start: performance.now(), shown: false });
  if (!raf) raf = requestAnimationFrame(frame);
}

/** Start once the element (and, for an image, its pixels) is ready. */
function begin(el: HTMLElement) {
  if (el instanceof HTMLImageElement && !(el.complete && el.naturalWidth > 0)) {
    const go = () => run(el);
    el.addEventListener('load', go, { once: true });
    el.addEventListener('error', () => (el.dataset.preveal = 'in'), { once: true });
    return;
  }
  run(el);
}

/**
 * Reveal every element under `rootRef` that matches `selector` with the particle morph, once each,
 * as it enters the viewport (after the first-load overlay, if one is showing).
 */
export function useParticleReveal(rootRef: RefObject<HTMLElement | null>, selector: string) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const targets = Array.from(root.querySelectorAll<HTMLElement>(selector));
    targets.forEach((el) => {
      el.dataset.preveal = 'pending';
    });
    layerUsers += 1;

    let cancelled = false;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          io.unobserve(entry.target);
          begin(entry.target as HTMLElement);
        });
      },
      { threshold: 0.18, rootMargin: '0px 0px -6% 0px' },
    );
    void whenBooted().then(() => {
      if (!cancelled) targets.forEach((el) => io.observe(el));
    });

    return () => {
      cancelled = true;
      io.disconnect();
      targets.forEach((el) => {
        delete el.dataset.preveal;
        jobs.forEach((job) => job.el === el && jobs.delete(job));
      });
      layerUsers -= 1;
      if (layerUsers === 0) {
        cancelAnimationFrame(raf);
        raf = 0;
        layer?.remove();
        layer = null;
      }
    };
  }, [rootRef, selector]);
}
