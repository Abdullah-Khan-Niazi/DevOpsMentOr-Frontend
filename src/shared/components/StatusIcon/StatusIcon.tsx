import type { ReactNode } from 'react';
import type { ActionStatus } from '@/shared/hooks/useStatusDisplay';
import { cn } from '@/shared/utils';
import './StatusIcon.css';

export type StatusGlyphKind = 'loading' | 'success' | 'error';

/**
 * One transient glyph, optically centred in a square box (`1em` by default):
 *  - loading: a ring with a gap that rotates by `transform` only (compositor, never janks);
 *  - success: a check that draws itself (stroke-dashoffset transition);
 *  - error: a cross that draws itself and settles with a small rotation (spring).
 * Draw / settle are driven by `data-active` on this element or any ancestor
 * (`[data-active='true']`), so they are plain transitions: toggling mid-flight retargets from
 * the current value instead of restarting.
 */
export function StatusGlyph({ kind, className }: { kind: StatusGlyphKind; className?: string }) {
  if (kind === 'loading') {
    return (
      <span className={cn('status-glyph status-glyph--loading', className)} aria-hidden="true">
        <span className="status-glyph__ring" />
      </span>
    );
  }
  return (
    <svg
      className={cn('status-glyph', `status-glyph--${kind}`, className)}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {kind === 'success' ? (
        <path d="M5.5 12.75 10 17.25 18.5 7" pathLength={1} className="status-glyph__draw" />
      ) : (
        <>
          <path d="M7 7l10 10" pathLength={1} className="status-glyph__draw" />
          <path
            d="M17 7 7 17"
            pathLength={1}
            className="status-glyph__draw status-glyph__draw--2"
          />
        </>
      )}
    </svg>
  );
}

export interface StatusIconProps {
  status: ActionStatus;
  /** What shows while idle (an `Icon`, nothing for a pure status indicator). */
  idle?: ReactNode;
  /** Accessible text announced politely when the status changes (visually hidden). */
  label?: string;
  className?: string;
}

/**
 * Stack of idle / loading / success / error glyphs that cross-fade and scale from the centre
 * (no layout shift: the box is always `1.125em`). Interruptible: every change is a transition.
 * Pair with `useStatusDisplay` so loading is held for at least 300ms.
 *
 * ```tsx
 * const display = useStatusDisplay(mutation.isPending ? 'loading' : mutation.isError ? 'error' : 'idle');
 * <StatusIcon status={display} idle={<Icon name="save" size={16} />} label="Saving" />
 * ```
 */
export function StatusIcon({ status, idle, label, className }: StatusIconProps) {
  return (
    <span className={cn('status-icon', className)} data-status={status}>
      <span className="status-icon__slot" data-slot="idle" data-active={status === 'idle'}>
        {idle}
      </span>
      <span className="status-icon__slot" data-slot="loading" data-active={status === 'loading'}>
        <StatusGlyph kind="loading" />
      </span>
      <span className="status-icon__slot" data-slot="success" data-active={status === 'success'}>
        <StatusGlyph kind="success" />
      </span>
      <span className="status-icon__slot" data-slot="error" data-active={status === 'error'}>
        <StatusGlyph kind="error" />
      </span>
      {label ? (
        <span className="sr-only" role="status" aria-live="polite">
          {status === 'idle' ? '' : label}
        </span>
      ) : null}
    </span>
  );
}
