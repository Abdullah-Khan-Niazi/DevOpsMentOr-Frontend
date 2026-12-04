import type { ReactNode } from 'react';
import { Icon } from '@/shared/components/Icon';
import { cn } from '@/shared/utils';

export interface CollapsibleProps {
  open: boolean;
  children: ReactNode;
  id?: string;
  className?: string;
}

/**
 * Animated expand/collapse without measuring (grid rows 0fr -> 1fr). Closed
 * content is `inert`, so it is neither focusable nor read by assistive tech.
 */
export function Collapsible({ open, children, id, className }: CollapsibleProps) {
  return (
    <div id={id} className={cn('collapsible', className)} data-open={open ? 'true' : 'false'}>
      <div inert={!open} aria-hidden={open ? undefined : true}>
        {children}
      </div>
    </div>
  );
}

export interface DisclosureChevronProps {
  /** The same `open` you pass to `Collapsible`. */
  open: boolean;
  /** `down` (default) flips to point up when open; `right` turns to point up. */
  direction?: 'down' | 'right';
  size?: number;
  className?: string;
}

/**
 * The chevron for a `Collapsible` trigger. It rotates with the icon spring whenever `open`
 * changes, wherever it sits (no need for `aria-expanded` on its parent).
 *
 * ```tsx
 * <button aria-expanded={open} aria-controls="faq-1" onClick={toggle}>
 *   Question <DisclosureChevron open={open} />
 * </button>
 * <Collapsible id="faq-1" open={open}>Answer</Collapsible>
 * ```
 */
export function DisclosureChevron({
  open,
  direction = 'down',
  size = 18,
  className,
}: DisclosureChevronProps) {
  return (
    <Icon
      name={direction === 'right' ? 'chevron-right' : 'chevron-down'}
      size={size}
      disclosure={direction}
      expanded={open}
      className={className}
    />
  );
}
