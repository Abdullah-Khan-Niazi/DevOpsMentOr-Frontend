import { useLayoutEffect, type RefObject } from 'react';

/**
 * Origin-aware animation: overlays (dialogs, popovers, selects, FAB menus) scale out of the
 * control that opened them instead of the centre of the screen.
 *
 * One passive capture listener remembers where the last pointer press or keyboard activation
 * happened (a pointer position, or the centre of the focused control for Enter / Space).
 * `useOverlayOrigin` converts that point into a `transform-origin` on the overlay element the
 * first time it opens. No state, no re-render, no CSS custom property written on `:root`.
 */

interface OriginPoint {
  x: number;
  y: number;
  at: number;
}

const MAX_AGE_MS = 1500;
let last: OriginPoint | null = null;
let installed = false;

function install() {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener(
    'pointerdown',
    (event) => {
      last = { x: event.clientX, y: event.clientY, at: performance.now() };
    },
    { capture: true, passive: true },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const el = document.activeElement;
      if (!el || el === document.body) return;
      const rect = el.getBoundingClientRect();
      last = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
        at: performance.now(),
      };
    },
    { capture: true, passive: true },
  );
}

install();

/** The viewport point of the interaction that most recently happened (null when stale). */
export function getInteractionOrigin(maxAgeMs = MAX_AGE_MS): { x: number; y: number } | null {
  install();
  if (!last || performance.now() - last.at > maxAgeMs) return null;
  return { x: last.x, y: last.y };
}

/**
 * Sets `transform-origin` on `el` so a scale / translate entrance grows out of the interaction
 * point. `clamp` keeps the origin inside the element's box (a dialog opened from the sidebar
 * still scales from its nearest edge instead of flying in from far away).
 */
export function applyOriginTo(el: HTMLElement, { clamp = true }: { clamp?: boolean } = {}): void {
  const point = getInteractionOrigin();
  if (!point) return;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
  let x = point.x - rect.left;
  let y = point.y - rect.top;
  if (clamp) {
    x = Math.min(Math.max(x, 0), rect.width);
    y = Math.min(Math.max(y, 0), rect.height);
  }
  el.style.transformOrigin = `${Math.round(x)}px ${Math.round(y)}px`;
}

/**
 * Hook form: call with the overlay's root ref and `true` while it opens. The origin is read once,
 * on the opening commit, so the exit animation reverses toward the same point.
 */
export function useOverlayOrigin(ref: RefObject<HTMLElement | null>, active: boolean): void {
  useLayoutEffect(() => {
    if (!active || !ref.current) return;
    applyOriginTo(ref.current);
  }, [active, ref]);
}
