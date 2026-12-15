import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Marks each direct child of `rootRef` that is off screen with `data-offscreen`. A stylesheet rule then pauses
 * its looping animations, so a long page only animates what the visitor can see. The margin keeps a section
 * running slightly before it scrolls in, so nothing starts from a stopped frame.
 */
export function useOffscreenPause(
  rootRef: RefObject<HTMLElement | null>,
  margin = '160px 0px',
): void {
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          entry.target.toggleAttribute('data-offscreen', !entry.isIntersecting);
      },
      { rootMargin: margin },
    );
    for (const child of Array.from(root.children)) io.observe(child);
    return () => io.disconnect();
  }, [rootRef, margin]);
}
