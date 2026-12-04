import { useCallback, useEffect, useRef, useState } from 'react';

export type CopyStatus = 'idle' | 'success' | 'error';

/**
 * Copies text with `navigator.clipboard` and reports a transient status, so the button that
 * triggered it can swap its icon or label (copy -> check, "Copy" -> "Copied") instead of
 * firing a toast. `status` returns to `idle` after `resetMs` (default 1600).
 *
 * ```tsx
 * const { copy, status } = useCopyToClipboard();
 * <Button status={status} statusLabels={{ success: 'Copied', error: 'Copy failed' }}
 *         onClick={() => copy(token)}>Copy token</Button>
 * ```
 */
export function useCopyToClipboard(resetMs = 1600) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      window.clearTimeout(timer.current);
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        ok = false;
      }
      setStatus(ok ? 'success' : 'error');
      timer.current = window.setTimeout(() => setStatus('idle'), resetMs);
      return ok;
    },
    [resetMs],
  );

  return { copy, status, copied: status === 'success' };
}
