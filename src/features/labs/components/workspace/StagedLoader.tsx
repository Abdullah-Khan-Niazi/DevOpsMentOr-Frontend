import { Spinner } from '@/shared/components';
import { useStages } from '@/shared/hooks';
import { cn } from '@/shared/utils';

interface StagedLoaderProps {
  /** What is happening, in order; the last one holds. */
  stages: readonly string[];
  /** `dark` for the terminal surface, `light` for slides and panels. */
  tone?: 'dark' | 'light';
  className?: string;
}

/** Spinner plus cycling description for lab surfaces (LoadingState is light-only). */
export function StagedLoader({ stages, tone = 'dark', className }: StagedLoaderProps) {
  const text = useStages(undefined, stages);
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 text-center font-mono text-xs',
        tone === 'dark' ? 'text-pearl-200' : 'text-muted',
        className,
      )}
    >
      <Spinner
        className={cn('text-xl', tone === 'dark' ? 'text-pearl-100' : 'text-muted')}
        label={text}
      />
      <span key={text} className="motion-fade-in" role="status" aria-live="polite">
        {text}
      </span>
    </div>
  );
}
