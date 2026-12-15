import { useEffect, useRef, useState } from 'react';

/** Transient state of the action behind a control. */
export type ActionStatus = 'idle' | 'loading' | 'success' | 'error';

/** A loader that appeared must stay up at least this long, or it reads as a flicker. */
export const MIN_LOADING_MS = 300;
export const SUCCESS_RESET_MS = 1600;
export const ERROR_RESET_MS = 2400;

export interface StatusDisplayOptions {
  /** Minimum time `loading` stays visible once shown (default 300). */
  minLoadingMs?: number;
  /** Time success stays visible before the control returns to idle (default 1600). */
  successMs?: number;
  /** Time error stays visible before the control returns to idle (default 2400). */
  errorMs?: number;
  /** Fires when a success / error finished showing (the control is idle again). */
  onSettled?: (status: 'success' | 'error') => void;
}

/**
 * Turns the raw status of an async action into what the UI should show:
 *  - `loading` is held for `minLoadingMs` even when the request finishes sooner (no flicker),
 *  - `success` / `error` return to `idle` on their own (1.6s / 2.4s) and call `onSettled`.
 * Pure derivation + timers: nothing here blocks interaction, and a new status at any moment
 * simply retargets the display (interruptible).
 */
export function useStatusDisplay(
  requested: ActionStatus,
  { minLoadingMs = MIN_LOADING_MS, successMs, errorMs, onSettled }: StatusDisplayOptions = {},
): ActionStatus {
  const [previous, setPrevious] = useState(requested);
  const [held, setHeld] = useState(false);
  const [settledFor, setSettledFor] = useState<ActionStatus | null>(null);
  const loadingSince = useRef(0);
  const onSettledRef = useRef(onSettled);

  if (requested !== previous) {
    setPrevious(requested);
    setHeld(previous === 'loading' && requested !== 'loading');
    setSettledFor(null);
  }

  useEffect(() => {
    onSettledRef.current = onSettled;
  });

  // Hold `loading` until it has been visible for the minimum time.
  useEffect(() => {
    if (requested === 'loading') {
      loadingSince.current = performance.now();
      return;
    }
    if (!held) return;
    const wait = Math.max(0, minLoadingMs - (performance.now() - loadingSince.current));
    const timer = window.setTimeout(() => setHeld(false), wait);
    return () => window.clearTimeout(timer);
  }, [requested, held, minLoadingMs]);

  const shown: ActionStatus = held ? 'loading' : requested;

  // success / error auto-reset (after the loading hold has released).
  useEffect(() => {
    if (shown !== 'success' && shown !== 'error') return;
    const timer = window.setTimeout(
      () => {
        setSettledFor(shown);
        onSettledRef.current?.(shown);
      },
      shown === 'success' ? (successMs ?? SUCCESS_RESET_MS) : (errorMs ?? ERROR_RESET_MS),
    );
    return () => window.clearTimeout(timer);
  }, [shown, successMs, errorMs]);

  return settledFor === shown ? 'idle' : shown;
}
