import { useEffect, type RefObject } from 'react';

export interface ProximityWobbleOptions {
  /** Distance (px) from an element's edge at which it starts to react. */
  radius?: number;
  /** Maximum pull toward the cursor, in px. */
  pull?: number;
  /** Maximum 3D tilt, in degrees. */
  tilt?: number;
  /**
   * Fit each element to the free space around it: its reaction radius and pull shrink to half the
   * gap to its nearest sibling, so only the element under the cursor reacts and it never moves into
   * a neighbour. Also writes `--fit-sc`, the largest scale that still clears the neighbours, for
   * hover styles to cap against (`scale: min(1.2, var(--fit-sc))`).
   */
  fit?: boolean;
}

/**
 * Proximity-only cursor reaction for illustration assets. Each element matching `selector` inside
 * `rootRef` reacts only while the cursor is within `radius` of it: it leans toward the cursor and
 * tilts to face it, strongest when the cursor is on it, and settles back as the cursor leaves.
 *
 * Writes CSS variables on each element and leaves the motion to CSS (a springy transition gives the
 * wobble): `--hx`, `--hy` (pull, px), `--ax`, `--ay`, `--ang` (tilt axis and angle) and `--near`
 * (0..1), plus `--fit-sc` with `fit`. Fine pointers only, rAF-throttled, idle while the root is off screen, and inert under
 * reduced motion.
 */
export function useProximityWobble(
  rootRef: RefObject<HTMLElement | null>,
  selector: string,
  { radius = 140, pull = 10, tilt = 16, fit = false }: ProximityWobbleOptions = {},
) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!fine.matches || reduced.matches) return;

    const els = Array.from(root.querySelectorAll<HTMLElement>(selector));
    if (!els.length) return;
    const active = new Set<HTMLElement>();
    // Per-element reaction radius and pull (shrunk to the free space around it with `fit`).
    let radii = els.map(() => radius);
    let pulls = els.map(() => pull);
    const measure = () => {
      if (!fit) return;
      const rects = els.map((el) => {
        // Measure without the current wobble so the result is stable.
        const r = el.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height };
      });
      radii = rects.map((a, i) => {
        let room = Infinity;
        rects.forEach((b, j) => {
          if (i === j) return;
          const gx = Math.max(b.l - a.r, a.l - b.r, 0);
          const gy = Math.max(b.t - a.b, a.t - b.b, 0);
          room = Math.min(room, Math.hypot(gx, gy) / 2);
        });
        const r = Math.max(12, Math.min(radius, room));
        const size = Math.max(1, Math.min(a.w, a.h));
        els[i].style.setProperty('--fit-sc', (1 + (Math.min(room, 200) * 1.2) / size).toFixed(3));
        return r;
      });
      pulls = radii.map((r) => Math.min(pull, r * 0.3));
    };
    measure();
    let raf = 0;
    let px = -1e5;
    let py = -1e5;
    let onScreen = true;

    const reset = (el: HTMLElement) => {
      el.style.setProperty('--hx', '0px');
      el.style.setProperty('--hy', '0px');
      el.style.setProperty('--ang', '0deg');
      el.style.setProperty('--near', '0');
      active.delete(el);
    };

    const apply = () => {
      raf = 0;
      els.forEach((el, i) => {
        const radius = radii[i];
        const pull = pulls[i];
        const r = el.getBoundingClientRect();
        // Distance from the cursor to the element's box (0 when on it).
        const ex = Math.max(r.left - px, 0, px - r.right);
        const ey = Math.max(r.top - py, 0, py - r.bottom);
        const gap = Math.hypot(ex, ey);
        if (gap >= radius) {
          if (active.has(el)) reset(el);
          return;
        }
        active.add(el);
        const near = 1 - gap / radius;
        const k = near * near;
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const dx = px - cx;
        const dy = py - cy;
        const dist = Math.hypot(dx, dy) || 1;
        // Normalised offset of the cursor from the centre (about -1..1 across the box).
        const lx = Math.max(-1.5, Math.min(1.5, dx / (r.width / 2 || 1)));
        const ly = Math.max(-1.5, Math.min(1.5, dy / (r.height / 2 || 1)));
        const reach = Math.min(1, Math.hypot(lx, ly));
        el.style.setProperty('--hx', `${((dx / dist) * pull * k).toFixed(2)}px`);
        el.style.setProperty('--hy', `${((dy / dist) * pull * k).toFixed(2)}px`);
        el.style.setProperty('--ax', (-ly).toFixed(3));
        el.style.setProperty('--ay', lx.toFixed(3));
        el.style.setProperty('--ang', `${(reach * tilt * k).toFixed(2)}deg`);
        el.style.setProperty('--near', k.toFixed(3));
      });
    };
    const schedule = () => {
      if (!raf && onScreen) raf = requestAnimationFrame(apply);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      px = e.clientX;
      py = e.clientY;
      schedule();
    };
    const onLeaveWindow = () => {
      px = -1e5;
      py = -1e5;
      active.forEach(reset);
    };

    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      if (!onScreen) active.forEach(reset);
    });
    io.observe(root);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', measure);
    document.documentElement.addEventListener('pointerleave', onLeaveWindow);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', measure);
      document.documentElement.removeEventListener('pointerleave', onLeaveWindow);
      els.forEach(reset);
    };
  }, [rootRef, selector, radius, pull, tilt]);
}
