import { useEffect, useState } from 'react';

/**
 * Cycles through `stages` every `intervalMs` (default 1400) and holds on the last one, so a
 * loader can describe what is happening ("Opening your course", "Fetching lessons", "Almost
 * there"). Returns the current text, or `label` when there are no stages. Reduced motion does not
 * change the timing (the text swap is a plain fade).
 */
export function useStages(
  label: string | undefined,
  stages: readonly string[] | undefined,
  intervalMs = 1400,
): string | undefined {
  const [index, setIndex] = useState(0);
  const count = stages?.length ?? 0;

  useEffect(() => {
    if (count <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((current) => {
        if (current >= count - 1) {
          window.clearInterval(timer);
          return current;
        }
        return current + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [count, intervalMs]);

  if (stages && stages.length > 0) return stages[Math.min(index, stages.length - 1)];
  return label;
}
