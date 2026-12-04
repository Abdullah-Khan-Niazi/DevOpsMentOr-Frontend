import gsap from 'gsap';

/** Radial hyperspace starfield drawn on a canvas. State is tweened externally by gsap. */
export interface WarpState {
  /** 0.1 (points) .. ~14 (long streaks) */
  speed: number;
  /** Black backdrop alpha, 0..1 */
  dim: number;
}

interface Star {
  angle: number;
  r: number;
  depth: number;
  tint: boolean;
}

const COUNT = 420;

function spawn(scatter: boolean): Star {
  return {
    angle: Math.random() * Math.PI * 2,
    r: scatter ? 0.02 + Math.random() * 0.98 : 0.02 + Math.random() * 0.25,
    depth: 0.35 + Math.random() * 0.65,
    tint: Math.random() < 0.66,
  };
}

export function createWarp(canvas: HTMLCanvasElement, state: WarpState) {
  const ctx = canvas.getContext('2d');
  const stars = Array.from({ length: COUNT }, () => spawn(true));
  let w = 0;
  let h = 0;
  let dpr = 1;
  let running = false;
  let dark = '#000';
  let pearl = '#fff';
  let tint = '#fff';

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  };

  const readColors = () => {
    const cs = getComputedStyle(document.documentElement);
    dark = cs.getPropertyValue('--ink-deep').trim() || dark;
    pearl = cs.getPropertyValue('--pearl-100').trim() || pearl;
    tint = cs.getPropertyValue('--warp-star').trim() || pearl;
  };

  const tick = (_t: number, deltaMs: number) => {
    if (!ctx) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    const s = state.speed;
    const cx = (w / 2) * dpr;
    const cy = (h / 2) * dpr;
    const radius = Math.hypot(cx, cy);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (state.dim > 0) {
      ctx.globalAlpha = state.dim;
      ctx.fillStyle = dark;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.lineCap = 'round';
    for (const pass of [false, true]) {
      ctx.strokeStyle = pass ? tint : pearl;
      for (const star of stars) {
        if (star.tint !== pass) continue;
        star.r += (star.r * s * star.depth * 0.9 + 0.00002) * dt * 3;
        if (star.r > 1.05) Object.assign(star, spawn(false), { tint: star.tint });
        const head = star.r;
        const tail = head / (1 + s * star.depth * 0.16);
        const cos = Math.cos(star.angle);
        const sin = Math.sin(star.angle);
        ctx.globalAlpha = Math.min(1, head * 5) * (0.35 + 0.65 * star.depth);
        ctx.lineWidth = (0.8 + 1.4 * star.depth) * dpr;
        ctx.beginPath();
        ctx.moveTo(cx + cos * tail * radius, cy + sin * tail * radius);
        ctx.lineTo(cx + cos * head * radius + 0.01, cy + sin * head * radius);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  };

  return {
    start() {
      if (running) return;
      running = true;
      resize();
      readColors();
      window.addEventListener('resize', resize);
      gsap.ticker.add(tick);
    },
    stop() {
      if (!running) return;
      running = false;
      window.removeEventListener('resize', resize);
      gsap.ticker.remove(tick);
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}
