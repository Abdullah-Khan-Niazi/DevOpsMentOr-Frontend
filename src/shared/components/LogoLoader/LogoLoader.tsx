import { Logo } from '@/shared/components/Logo';
import { useStages } from '@/shared/hooks/useStages';
import { cn } from '@/shared/utils';
import './LogoLoader.css';

export interface LogoLoaderProps {
  /**
   * What is happening, shown under the mark and announced ("Opening your course"). Say what
   * the user waits for, not just "Loading". Without `label` or `stages` the loader shows only the
   * mark (announced as "Loading").
   */
  label?: string;
  /**
   * Several descriptions that cycle every `stageIntervalMs` (default 1400) with a crossfade; the
   * last one holds. Wins over `label`.
   */
  stages?: string[];
  stageIntervalMs?: number;
  /** Logo height in px at the 16px base scale (converted to rem). Default 56. */
  size?: number;
  /**
   * Fill the available space and center (route-level fallback). Without it the loader is an
   * inline block you can drop into a section.
   */
  fill?: boolean;
  className?: string;
}

/**
 * Brand loader: the DevOpsMentor mark appears as a faint outline and fills in with a
 * bottom-to-top wipe, looping. Reduced motion: no wipe, the filled mark gently pulses.
 * `role="status"`; the label (or the current stage) is visible and announced. It fades in after a short delay so loads
 * that finish quickly never flash it. Use for route-level Suspense and site pages; data-heavy
 * screens keep their shimmer skeletons.
 */
export function LogoLoader({
  label,
  stages,
  stageIntervalMs,
  size = 56,
  fill = false,
  className,
}: LogoLoaderProps) {
  const text = useStages(label, stages, stageIntervalMs);
  return (
    <div
      role="status"
      className={cn('logo-loader', fill && 'logo-loader--fill', className)}
      style={{ ['--logo-loader-size' as string]: `${size / 16}rem` }}
    >
      <span className="logo-loader__mark" aria-hidden="true">
        <Logo variant="mark" className="logo-loader__ghost" />
        <Logo variant="mark" className="logo-loader__fill" />
      </span>
      {text ? (
        <span key={text} className="logo-loader__label">
          {text}
        </span>
      ) : (
        <span className="sr-only">Loading</span>
      )}
    </div>
  );
}
