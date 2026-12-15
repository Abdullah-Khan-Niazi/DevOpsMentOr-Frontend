import { Spinner } from '@/shared/components/Spinner';
import { TextSwap } from '@/shared/components/TextSwap';
import { useStages } from '@/shared/hooks/useStages';

interface LoadingStateProps {
  /** What is loading, in words ("Loading your badges"). */
  label?: string;
  /**
   * Several descriptions that cycle every `stageIntervalMs` (default 1400) with an in-place text
   * swap; the last one holds. Wins over `label`.
   */
  stages?: string[];
  stageIntervalMs?: number;
}

export function LoadingState({
  label = 'Loading this section',
  stages,
  stageIntervalMs,
}: LoadingStateProps) {
  const text = useStages(label, stages, stageIntervalMs) ?? label;
  const items = stages && stages.length > 0 ? stages : [label];
  const active = Math.max(0, items.indexOf(text));
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-sm text-muted">
      <Spinner label={text} />
      {/* All stages share one grid cell: the longest sets the width, so the swap never shifts. */}
      <TextSwap items={items} active={active} className="justify-items-center text-center" />
      <span className="sr-only" role="status" aria-live="polite">
        {text}
      </span>
    </div>
  );
}
