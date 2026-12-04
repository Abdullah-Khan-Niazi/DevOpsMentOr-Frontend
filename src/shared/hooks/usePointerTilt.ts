import { useEffect, useRef } from 'react';

export interface PointerTiltOptions {
  /** Maximum rotation in degrees on each axis. */
  max?: number;
  /** Scale applied while the pointer is over the surface (read by `.tilt-surface`). */
  scale?: number;
  /** Element whose pointer movement drives the tilt; defaults to the tilted element itself. */
  trackRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Pointer tilt: writes `--tilt-x` / `--tilt-y` (deg), `--glare-x` / `--glare-y` (%),
 * `--pointer-x` / `--pointer-y` (-1..1) and `--tilt-active` (0|1) on the returned ref's element,
 * so the global `.tilt-surface` / `.tilt-surface__glare` utilities (globals.css) can render a
 * 3D tilt with a following highlight. rAF-throttled, fine pointers only, off under reduced
 * motion; values spring back to rest on leave via the utility's transition.
 */
export function usePointerTilt<T extends HTMLElement>({
  max = 8,
  scale = 1.02,
  trackRef,
}: PointerTiltOptions = {}) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    const area = trackRef?.current ?? el;
    if (!el || !area) return;
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!fine.matches || reduced.matches) return;

    el.style.setProperty('--tilt-scale', String(scale));
    let raf = 0;
    let last: PointerEvent | null = null;

    const set = (nx: number, ny: number, active: boolean) => {
      el.style.setProperty('--pointer-x', nx.toFixed(3));
      el.style.setProperty('--pointer-y', ny.toFixed(3));
      el.style.setProperty('--tilt-x', `${(-ny * max).toFixed(2)}deg`);
      el.style.setProperty('--tilt-y', `${(nx * max).toFixed(2)}deg`);
      el.style.setProperty('--glare-x', `${((nx + 1) * 50).toFixed(1)}%`);
      el.style.setProperty('--glare-y', `${((ny + 1) * 50).toFixed(1)}%`);
      el.style.setProperty('--tilt-active', active ? '1' : '0');
    };

    const apply = () => {
      raf = 0;
      if (!last) return;
      const rect = el.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((last.clientX - rect.left) / rect.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, ((last.clientY - rect.top) / rect.height) * 2 - 1));
      set(nx, ny, true);
    };

    const onMove = (event: PointerEvent) => {
      last = event;
      if (!raf) raf = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      last = null;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      set(0, 0, false);
    };

    set(0, 0, false);
    area.addEventListener('pointermove', onMove, { passive: true });
    area.addEventListener('pointerleave', onLeave);
    return () => {
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerleave', onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [max, scale, trackRef]);

  return ref;
}
