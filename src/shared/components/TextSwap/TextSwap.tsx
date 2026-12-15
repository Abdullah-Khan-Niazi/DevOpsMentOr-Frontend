import type { ReactNode } from 'react';
import { cn } from '@/shared/utils';
import './TextSwap.css';

export interface TextSwapProps {
  /** Every text that can ever show. All are laid out in one grid cell: the widest / tallest one
   *  reserves the space, so swapping never shifts the layout around it. */
  items: ReadonlyArray<ReactNode>;
  /** Index of the visible item. Items before it wait above, items after it wait below. */
  active: number;
  className?: string;
}

/**
 * In-place text swap: the previous text slides up and blurs out while the next one slides up and
 * in from below. Transitions only (opacity / translate / filter), so a change mid-swap retargets
 * from the current position. Hidden items are `aria-hidden`; announce the change with a live
 * region where it matters (see `SaveStatus`, `LoadingState`).
 */
export function TextSwap({ items, active, className }: TextSwapProps) {
  return (
    <span className={cn('text-swap', className)}>
      {items.map((item, index) => (
        <span
          key={index}
          className="text-swap__item"
          data-pos={index < active ? 'before' : index > active ? 'after' : 'active'}
          aria-hidden={index === active ? undefined : true}
        >
          {item}
        </span>
      ))}
    </span>
  );
}
