import { useEffect, useRef, useState } from 'react';

/**
 * True for `durationMs` (default 900) each time `value` increases, for one-shot attention
 * animations such as the bell wiggle when a new notification arrives. The first value never
 * triggers. Pair with the `.icon-wiggle` class from Icon.css:
 *
 * ```tsx
 * const wiggle = useAttentionPulse(unreadCount);
 * <Icon name="bell" className={wiggle ? 'icon-wiggle' : undefined} />
 * ```
 */
export function useAttentionPulse(value: number | null | undefined, durationMs = 900): boolean {
  const [active, setActive] = useState(false);
  const previous = useRef<number | null | undefined>(value);

  useEffect(() => {
    const before = previous.current;
    previous.current = value;
    if (typeof value !== 'number' || typeof before !== 'number' || value <= before) return;
    setActive(true);
    const timer = window.setTimeout(() => setActive(false), durationMs);
    return () => window.clearTimeout(timer);
  }, [value, durationMs]);

  return active;
}
