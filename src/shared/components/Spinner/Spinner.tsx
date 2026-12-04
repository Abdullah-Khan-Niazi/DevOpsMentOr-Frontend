import { cn } from '@/shared/utils';

interface SpinnerProps {
  className?: string;
  label?: string;
}

/**
 * Ring spinner (CSS only, `.spin-ring` in globals.css); size follows the font size and
 * defaults to 1.25rem (override with a `text-*` class). `role="status"` with an accessible
 * label. Reduced motion swaps rotation for a soft pulse.
 */
export function Spinner({ className, label = 'Loading' }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn('spin-ring text-xl text-muted', className)}
    />
  );
}
