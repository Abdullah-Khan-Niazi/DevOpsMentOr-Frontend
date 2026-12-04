import { useCallback, useEffect, useRef, useState } from 'react';

export interface DwellStepsOptions {
  /** When false the hook stays at step 0 and attaches nothing. */
  enabled?: boolean;
  /** Milliseconds per step when stepping back down on leave. */
  releaseMs?: number;
}

/**
 * Staged attention: while the pointer or keyboard focus engages the element, `step` climbs
 * 0 -> 1 -> 2 ..., where `steps[n]` is the delay (ms, from engagement) at which step n+1 is
 * reached (`[0, 350]`: step 1 at once, step 2 after a 350ms dwell). On leave it steps back down
 * one level at a time. Touch (coarse pointer) engages while the element sits in the vertical
 * centre band of the viewport. Under reduced motion the step is capped at 1.
 *
 * Bind the returned `ref` to the element and mirror `step` into a `data-step` attribute.
 */
export function useDwellSteps<T extends HTMLElement>(
  steps: number[],
  { enabled = true, releaseMs = 160 }: DwellStepsOptions = {},
) {
  const ref = useRef<T>(null);
  const [step, setStep] = useState(0);
  const stepsKey = steps.join(',');
  const timers = useRef<number[]>([]);

  const clear = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const delays = stepsKey ? stepsKey.split(',').map(Number) : [];
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const max = reduced ? Math.min(1, delays.length) : delays.length;
    let engaged = false;

    const engage = () => {
      if (engaged) return;
      engaged = true;
      clear();
      for (let n = 1; n <= max; n++) {
        const delay = delays[n - 1] ?? 0;
        if (delay <= 0) setStep((s) => Math.max(s, n));
        else timers.current.push(window.setTimeout(() => setStep((s) => Math.max(s, n)), delay));
      }
    };

    const release = () => {
      if (!engaged) return;
      engaged = false;
      clear();
      setStep((current) => {
        for (let n = 1; n <= current; n++) {
          timers.current.push(window.setTimeout(() => setStep(current - n), n * releaseMs));
        }
        return current;
      });
    };

    const onFocusOut = (event: FocusEvent) => {
      if (!el.contains(event.relatedTarget as Node | null)) release();
    };

    el.addEventListener('pointerenter', engage);
    el.addEventListener('pointerleave', release);
    el.addEventListener('focusin', engage);
    el.addEventListener('focusout', onFocusOut);

    let observer: IntersectionObserver | null = null;
    if (window.matchMedia('(hover: none), (pointer: coarse)').matches) {
      observer = new IntersectionObserver(
        ([entry]) => (entry.isIntersecting ? engage() : release()),
        { rootMargin: '-40% 0px -40% 0px' },
      );
      observer.observe(el);
    }

    return () => {
      el.removeEventListener('pointerenter', engage);
      el.removeEventListener('pointerleave', release);
      el.removeEventListener('focusin', engage);
      el.removeEventListener('focusout', onFocusOut);
      observer?.disconnect();
      clear();
    };
  }, [enabled, stepsKey, releaseMs, clear]);

  return { ref, step: enabled ? step : 0 };
}
