import { useEffect, useState } from 'react';
import { usePrefersReducedMotion } from './usePrefersReducedMotion';

const COUNT_UP_MS = 600;

interface CountUp {
  from: number;
  to: number;
}

/**
 * Number ticker for XP and score values. Counts from the value on screen to
 * `target` when it changes; the first value and reduced motion show the
 * target directly. Format the returned number at the call site.
 */
export function useCountUp(target: number | null): number | null {
  const reduceMotion = usePrefersReducedMotion();
  const [prevTarget, setPrevTarget] = useState(target);
  const [anim, setAnim] = useState<CountUp | null>(null);
  const [frame, setFrame] = useState<number | null>(null);

  // Adjust state during render when the target changes (no effect round trip):
  // a change mid-animation continues from the value on screen.
  if (target !== prevTarget) {
    const shown = anim ? (frame ?? anim.from) : prevTarget;
    setPrevTarget(target);
    setFrame(null);
    setAnim(
      !reduceMotion && shown !== null && target !== null && shown !== target
        ? { from: shown, to: target }
        : null,
    );
  }

  useEffect(() => {
    if (!anim) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / COUNT_UP_MS);
      if (t >= 1) {
        setAnim(null);
        setFrame(null);
        return;
      }
      const eased = 1 - (1 - t) ** 3;
      setFrame(Math.round(anim.from + (anim.to - anim.from) * eased));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [anim]);

  if (reduceMotion || !anim) return target;
  return frame ?? anim.from;
}
