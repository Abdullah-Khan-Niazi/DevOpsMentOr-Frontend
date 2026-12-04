import { Spinner } from '@/shared/components/Spinner';
import { useStages } from '@/shared/hooks/useStages';

interface LoadingStateProps {
  /** What is loading, in words ("Loading your badges"). */
  label?: string;
  /**
   * Several descriptions that cycle every `stageIntervalMs` (default 1400) with a crossfade;
   * the last one holds. Wins over `label`.
   */
  stages?: string[];
  stageIntervalMs?: number;
}

export function LoadingState({
  label = 'Loading this section',
  stages,
  stageIntervalMs,
}: LoadingStateProps) {
  const text = useStages(label, stages, stageIntervalMs);
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-3 text-sm text-muted">
      <Spinner label={text} />
      <span key={text} className="motion-fade-in" role="status" aria-live="polite">
        {text}
      </span>
    </div>
  );
}
