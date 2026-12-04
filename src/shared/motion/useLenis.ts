import { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let active: Lenis | null = null;

/** The Lenis instance created by `useLenis` on the current page (null when none is running). */
export function getActiveLenis(): Lenis | null {
  return active;
}

/**
 * Lenis smooth scrolling for the page that calls it: created on mount, destroyed on unmount.
 * Lenis is driven by the gsap ticker (one rAF loop for everything) and feeds ScrollTrigger on
 * every scroll event. `lagSmoothing(0)` keeps the timeline in step with real time after a stall.
 * Pass `enabled = false` (reduced motion) to leave native scrolling alone.
 */
export function useLenis(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const lenis = new Lenis({ autoRaf: false, lerp: 0.085, wheelMultiplier: 0.9 });
    active = lenis;
    const onTick = (time: number) => lenis.raf(time * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(onTick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(onTick);
      lenis.off('scroll', ScrollTrigger.update);
      lenis.destroy();
      if (active === lenis) active = null;
      gsap.ticker.lagSmoothing(500, 33); // gsap defaults
    };
  }, [enabled]);
}
