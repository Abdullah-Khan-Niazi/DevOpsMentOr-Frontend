import { cn } from '@/shared/utils';
import './ProgressBar.css';

export interface ProgressBarProps {
  value: number;
  max?: number;
  /** Accessible name (for example "Course progress"). */
  label: string;
  size?: 'sm' | 'md';
  /**
   * Unknown duration: the fill sweeps along the track and `aria-valuenow` is omitted.
   * Reduced motion shows a soft pulse instead.
   */
  indeterminate?: boolean;
  className?: string;
}

/**
 * `role="progressbar"`. The fill width springs to its value (spatial-slow); the fill
 * is marked complete at 100%. Values are clamped to [0, max].
 */
export function ProgressBar({
  value,
  max = 100,
  label,
  size = 'md',
  indeterminate = false,
  className,
}: ProgressBarProps) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const safeValue = Number.isFinite(value) ? Math.min(Math.max(value, 0), safeMax) : 0;
  const percent = (safeValue / safeMax) * 100;

  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-valuenow={indeterminate ? undefined : Math.round(safeValue)}
      aria-busy={indeterminate || undefined}
      data-complete={!indeterminate && percent >= 100 ? 'true' : undefined}
      className={cn(
        'progress-bar',
        `progress-bar--${size}`,
        indeterminate && 'progress-bar--indeterminate',
        className,
      )}
    >
      <span
        className="progress-bar__fill"
        style={indeterminate ? undefined : { width: `${percent}%` }}
      />
    </div>
  );
}
