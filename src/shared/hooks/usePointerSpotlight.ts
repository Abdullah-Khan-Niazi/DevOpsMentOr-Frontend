import { useEffect } from 'react';

/**
 * Pointer spotlight: writes `--spot-x` / `--spot-y` (px, relative to the card) on whichever
 * `.spot` element the pointer is over, so the global `.spot::after` highlight follows the
 * cursor. One delegated listener for the whole app (mount once, in `App`); fine pointers
 * only, and off under reduced motion.
 */
export function usePointerSpotlight(): void {
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!fine.matches || reduced.matches) return;

    let raf = 0;
    let lastEvent: PointerEvent | null = null;

    const apply = () => {
      raf = 0;
      const event = lastEvent;
      if (!event || !(event.target instanceof Element)) return;
      const card = event.target.closest<HTMLElement>('.spot');
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--spot-x', `${event.clientX - rect.left}px`);
      card.style.setProperty('--spot-y', `${event.clientY - rect.top}px`);
    };

    const onMove = (event: PointerEvent) => {
      lastEvent = event;
      if (!raf) raf = requestAnimationFrame(apply);
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      document.removeEventListener('pointermove', onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
}
