import gsap from 'gsap';

/**
 * Pixel dissolve drawn on a canvas. A grid of square cells, each with a random delay (plus a slight
 * radial bias from an origin point). 'cover': cells lift and turn the target colour. 'uncover':
 * a fully coloured canvas dissolves cell by cell. Only cells that are mid-animation are redrawn.
 */
export type PixelMode = 'cover' | 'uncover';

const MAX_CELLS = 2000;
const CELL_DURATION = 0.38;
const LIFT_PX = 4;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

export interface PixelColors {
  /** Flash colour cells start from when covering. */
  flash: string;
}

export function createPixels(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d');
  let dpr = 1;
  let cols = 0;
  let rows = 0;
  let cellCss = 32;
  let xs: number[] = [];
  let ys: number[] = [];
  let order: Uint16Array | Uint32Array = new Uint16Array(0);
  let delays = new Float32Array(0);
  let mode: PixelMode = 'cover';
  let color = '#000';
  let flash = '#fff';
  let elapsed = 0;
  let total = 1;
  let head = 0;
  let running = false;
  let onDone: (() => void) | undefined;
  let held: string | null = null;

  const measure = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const base = w < 640 ? 20 : 32;
    cellCss = Math.max(base, Math.ceil(Math.sqrt((w * h) / MAX_CELLS)));
    cols = Math.ceil(w / cellCss);
    rows = Math.ceil(h / cellCss);
    xs = Array.from({ length: cols + 1 }, (_, c) =>
      Math.min(canvas.width, Math.round(c * cellCss * dpr)),
    );
    ys = Array.from({ length: rows + 1 }, (_, r) =>
      Math.min(canvas.height, Math.round(r * cellCss * dpr)),
    );
  };

  const paintFull = (c: string) => {
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  const drawCell = (i: number, p: number) => {
    if (!ctx) return;
    const c = i % cols;
    const r = (i - c) / cols;
    const x0 = xs[c];
    const y0 = ys[r];
    const w = xs[c + 1] - x0;
    const h = ys[r + 1] - y0;
    if (mode === 'cover') {
      if (p >= 1) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = color;
        ctx.fillRect(x0, y0, w, h);
        return;
      }
      const s = p < 0.6 ? 0.6 + 0.44 * easeOut(p / 0.6) : 1.04 - 0.04 * ((p - 0.6) / 0.4);
      const dw = w * s;
      const dh = h * s;
      const dx = x0 + (w - dw) / 2;
      const dy = y0 + (h - dh) / 2 - LIFT_PX * dpr * (1 - p);
      ctx.globalAlpha = 1;
      ctx.fillStyle = flash;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.globalAlpha = clamp01((p - 0.15) / 0.5);
      ctx.fillStyle = color;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.globalAlpha = 1;
      return;
    }
    ctx.clearRect(x0, y0, w, h);
    if (p >= 1) return;
    const dw = w * (1 - p);
    const dh = h * (1 - p);
    ctx.globalAlpha = 1 - p;
    ctx.fillStyle = color;
    ctx.fillRect(x0 + (w - dw) / 2, y0 + (h - dh) / 2 - LIFT_PX * dpr * p, dw, dh);
    ctx.globalAlpha = 1;
  };

  const finish = () => {
    if (!running) return;
    running = false;
    gsap.ticker.remove(tick);
    if (mode === 'cover') {
      paintFull(color);
      held = color;
    } else {
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
      held = null;
    }
    const cb = onDone;
    onDone = undefined;
    cb?.();
  };

  function tick(_t: number, deltaMs: number) {
    elapsed += Math.min(deltaMs, 50) / 1000;
    if (!ctx) return finish();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Cells share one duration, so they finish in delay order: `head` skips the finished ones.
    for (let k = head; k < order.length; k++) {
      const d = delays[k];
      if (d > elapsed) break;
      const p = (elapsed - d) / CELL_DURATION;
      drawCell(order[k], clamp01(p));
      if (p >= 1 && k === head) head++;
    }
    if (elapsed >= total) finish();
  }

  const build = (origin: { x: number; y: number }, span: number) => {
    const n = cols * rows;
    const ox = origin.x / cellCss;
    const oy = origin.y / cellCss;
    const maxD = Math.hypot(Math.max(ox, cols - ox), Math.max(oy, rows - oy)) || 1;
    const keys = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const c = i % cols;
      const r = (i - c) / cols;
      const dist = Math.hypot(c + 0.5 - ox, r + 0.5 - oy) / maxD;
      keys[i] = 0.7 * Math.random() + 0.3 * dist;
    }
    const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => keys[a] - keys[b]);
    order = n > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx);
    delays = new Float32Array(n);
    const maxKey = keys[idx[n - 1]] || 1;
    const minKey = keys[idx[0]];
    for (let k = 0; k < n; k++) {
      delays[k] = ((keys[idx[k]] - minKey) / (maxKey - minKey || 1)) * (span - CELL_DURATION);
    }
  };

  const onResize = () => {
    const wasRunning = running;
    if (wasRunning) finish();
    measure();
    if (held && !wasRunning) paintFull(held);
    else if (held) paintFull(held);
  };

  measure();
  window.addEventListener('resize', onResize);

  return {
    /** Stop any run and leave the canvas as is. */
    halt() {
      if (!running) return;
      running = false;
      gsap.ticker.remove(tick);
      onDone = undefined;
    },
    /** Clear to transparent. */
    clear() {
      this.halt();
      held = null;
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    },
    /** Paint the whole canvas in one colour (full cover). */
    fill(c: string) {
      this.halt();
      held = c;
      paintFull(c);
    },
    run(
      m: PixelMode,
      c: string,
      opts: { duration: number; origin?: { x: number; y: number }; flash: string },
      done?: () => void,
    ) {
      this.halt();
      mode = m;
      color = c;
      flash = opts.flash;
      total = opts.duration;
      elapsed = 0;
      head = 0;
      onDone = done;
      held = null;
      build(opts.origin ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 }, total);
      if (m === 'uncover') paintFull(c);
      running = true;
      gsap.ticker.add(tick);
    },
    destroy() {
      this.clear();
      window.removeEventListener('resize', onResize);
    },
  };
}
