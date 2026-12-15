import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ImgHTMLAttributes,
} from 'react';
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion';
import { readInk } from '../ParticleLogoLoader';
import './ParticleImage.css';

export interface ParticleImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  alt: string;
  /** Optional aspect ratio (w / h) used to reserve the box when width/height attrs are absent. */
  aspect?: number;
  /**
   * Classes that animate the image (e.g. a CSS drift). Also applied to the placeholder canvas so
   * it moves in lockstep with the image instead of sitting at the image's layout box.
   */
  syncClassName?: string;
}

type Status = 'loading' | 'loaded' | 'error';
const FADE_MS = 400;
const SHAPE_MS = 2600;

interface P {
  x: number;
  y: number;
  seed: number;
}

/** Normalized (0..1) targets for each loose shape. */
function buildShapes(n: number): Array<Array<[number, number]>> {
  const rnd = (i: number, k: number) => {
    const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  const cloud: Array<[number, number]> = [];
  const ring: Array<[number, number]> = [];
  const grid: Array<[number, number]> = [];
  const cols = Math.ceil(Math.sqrt(n));
  for (let i = 0; i < n; i++) {
    const a = rnd(i, 1) * Math.PI * 2;
    const r = Math.sqrt(rnd(i, 2)) * 0.36;
    cloud.push([0.5 + Math.cos(a) * r * 1.2, 0.5 + Math.sin(a) * r]);
    const t = (i / n) * Math.PI * 2;
    ring.push([0.5 + Math.cos(t) * 0.34, 0.5 + Math.sin(t) * 0.34]);
    grid.push([
      0.2 + ((i % cols) / (cols - 1 || 1)) * 0.6,
      0.2 + (Math.floor(i / cols) / (cols - 1 || 1)) * 0.6,
    ]);
  }
  return [cloud, ring, grid];
}

const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * Image with a morphing-particle placeholder shown until the asset has fully loaded.
 * Renders the <img> plus an absolutely positioned canvas sibling aligned to the image's box
 * (via offset geometry), so existing layout/classes are untouched.
 */
export function ParticleImage({
  src,
  alt,
  aspect,
  syncClassName,
  style,
  onLoad,
  onError,
  ...imgProps
}: ParticleImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();
  const [status, setStatus] = useState<Status>('loading');
  const [canvasMounted, setCanvasMounted] = useState(true);
  const [visible, setVisible] = useState(false);
  const statusRef = useRef<Status>('loading');
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const finish = (img: HTMLImageElement) => {
    const done = () => setStatus('loaded');
    if (typeof img.decode === 'function') img.decode().then(done, done);
    else done();
  };

  // Reset when src changes; skip all work when already cached/complete.
  useLayoutEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete && img.naturalWidth > 0) {
      setStatus('loaded');
      setCanvasMounted(false);
    } else if (img.complete && img.currentSrc) {
      setStatus('error');
      setCanvasMounted(true);
    } else {
      setStatus('loading');
      setCanvasMounted(true);
    }
  }, [src]);

  // Unmount the canvas after the crossfade.
  useEffect(() => {
    if (status !== 'loaded') return;
    const id = window.setTimeout(() => setCanvasMounted(false), FADE_MS + 50);
    return () => window.clearTimeout(id);
  }, [status]);

  // Viewport tracking.
  useEffect(() => {
    const img = imgRef.current;
    if (!img || !canvasMounted || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), {
      rootMargin: '100px',
    });
    io.observe(img);
    return () => io.disconnect();
  }, [canvasMounted]);

  // Canvas drawing.
  useEffect(() => {
    const canvas = canvasRef.current;
    const img = imgRef.current;
    if (!canvasMounted || !canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ink = readInk();
    let w = 0;
    let h = 0;
    let dpr = 1;
    let particles: P[] = [];
    let shapes: Array<Array<[number, number]>> = [];

    const layout = () => {
      w = img.offsetWidth;
      h = img.offsetHeight;
      canvas.style.left = `${img.offsetLeft}px`;
      canvas.style.top = `${img.offsetTop}px`;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      const n = Math.max(80, Math.min(200, Math.round((w * h) / 700)));
      if (particles.length !== n) {
        shapes = buildShapes(n);
        particles = shapes[0].map(([x, y], i) => ({ x, y, seed: i }));
      }
    };

    const draw = (t: number, converge: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = ink;
      const size = Math.max(1.2, Math.min(w, h) / 70);
      const phase = t / SHAPE_MS;
      const a = Math.floor(phase) % shapes.length;
      const b = (a + 1) % shapes.length;
      const k = ease(Math.min(1, Math.max(0, (phase % 1) * 1.6 - 0.3)));
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const [ax, ay] = shapes[a][i];
        const [bx, by] = shapes[b][i];
        let tx = ax + (bx - ax) * k;
        let ty = ay + (by - ay) * k;
        const drift = 0.012;
        tx += Math.sin(t / 900 + p.seed) * drift;
        ty += Math.cos(t / 1100 + p.seed * 1.7) * drift;
        tx += (0.5 - tx) * converge;
        ty += (0.5 - ty) * converge;
        p.x += (tx - p.x) * 0.12;
        p.y += (ty - p.y) * 0.12;
        ctx.globalAlpha = (0.18 + 0.22 * ((i % 5) / 4)) * (1 - converge * 0.6);
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    layout();
    const ro = new ResizeObserver(() => {
      layout();
      if (reduced || statusRef.current === 'error') draw(0, 0);
    });
    ro.observe(img);

    let raf = 0;
    let start = 0;
    let convergeStart = 0;
    const frame = (now: number) => {
      if (!start) start = now;
      let converge = 0;
      if (statusRef.current === 'loaded') {
        if (!convergeStart) convergeStart = now;
        converge = Math.min(1, (now - convergeStart) / FADE_MS);
      }
      draw(now - start, converge);
      raf = requestAnimationFrame(frame);
    };

    if (reduced || status === 'error') {
      // Snap particles to the first shape and paint one static faint frame.
      for (let i = 0; i < particles.length; i++) {
        particles[i].x = shapes[0][i][0];
        particles[i].y = shapes[0][i][1];
      }
      draw(0, 0);
    } else if (visible) {
      raf = requestAnimationFrame(frame);
    }
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [canvasMounted, visible, reduced, status]);

  const loaded = status === 'loaded';
  const failed = status === 'error';
  const imgStyle: CSSProperties = {
    ...style,
    ...(aspect && !imgProps.width && !imgProps.height ? { aspectRatio: String(aspect) } : null),
    ...(loaded || failed ? null : { opacity: 0 }),
    ...(reduced
      ? { transition: `opacity ${FADE_MS}ms ease` }
      : { transition: `opacity ${FADE_MS}ms ease, filter ${FADE_MS}ms ease` }),
    // Blur only while the placeholder is on screen: a blurred, invisible image far below the fold is a
    // full-size filter layer the compositor repaints on every frame for nothing.
    ...(!reduced && !loaded && !failed && visible ? { filter: 'blur(8px)' } : null),
  };

  return (
    <>
      <img
        {...imgProps}
        ref={imgRef}
        src={src}
        alt={alt}
        style={imgStyle}
        onLoad={(e) => {
          onLoad?.(e);
          finish(e.currentTarget);
        }}
        onError={(e) => {
          onError?.(e);
          setStatus('error');
        }}
      />
      {canvasMounted && (
        <canvas
          ref={canvasRef}
          className={syncClassName ? `pimg-canvas ${syncClassName}` : 'pimg-canvas'}
          data-state={loaded ? 'done' : failed ? 'error' : 'loading'}
          aria-hidden="true"
        />
      )}
    </>
  );
}
