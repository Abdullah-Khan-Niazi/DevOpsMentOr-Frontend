import { StatusGlyph } from '@/shared/components/StatusIcon';
import { cn } from '@/shared/utils';

interface SpinnerProps {
  className?: string;
  label?: string;
}

/**
 * Loader glyph (the shared `StatusGlyph`: a 270-degree ring rotating by `rotate` only, optically
 * centred, 1.25rem by default; override the size with a `text-*` class). `role="status"` with an
 * accessible label. Reduced motion swaps rotation for a soft pulse.
 */
export function Spinner({ className, label = 'Loading' }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label}
      data-active="true"
      className={cn('inline-flex text-xl text-muted', className)}
    >
      <StatusGlyph kind="loading" />
    </span>
  );
}
