import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/shared/utils';
import './Card.css';

// Global Card primitive.
// Surface: --pearl-100; border: 1px --paper-line; radius: --radius-md.
// Interactive: hover lift + elevation (spatial-default spring), press, selected,
// selected + hover (dedicated), focus-visible ring, disabled, busy. See Card.css.
// The card is a div by default: pass `as` for the right element (`section`, `article`, `li`...),
// and `role`, `tabIndex` and key handlers (or wrap a link / button) when it is a control, plus
// `aria-disabled` / `aria-busy` for those states.

type CardElement =
  | 'div'
  | 'section'
  | 'article'
  | 'aside'
  | 'li'
  | 'ul'
  | 'ol'
  | 'header'
  | 'footer'
  | 'main'
  | 'nav'
  | 'form';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Rendered element (default `div`). Use it for semantics, for example `as="article"` or `as="li"`. */
  as?: CardElement;
  interactive?: boolean;
  highlighted?: boolean;
  /** Selected look (tinted layer, ink border); also sets `data-selected`. Pair with aria on the control. */
  selected?: boolean;
  children: ReactNode;
}

export function Card({
  as = 'div',
  interactive = false,
  highlighted = false,
  selected = false,
  className,
  children,
  ...props
}: CardProps) {
  const Tag = as as 'div';
  return (
    <Tag
      className={cn(
        'card',
        interactive && 'card--interactive state-layer',
        highlighted && 'card--highlighted',
        selected && 'card--selected',
        className,
      )}
      data-selected={selected ? 'true' : undefined}
      {...props}
    >
      {children}
    </Tag>
  );
}
