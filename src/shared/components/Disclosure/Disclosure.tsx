import { useId, useState, type ReactNode } from 'react';
import { Collapsible, DisclosureChevron } from '@/shared/components/Collapsible';
import { cn } from '@/shared/utils';
import './Disclosure.css';

export interface DisclosureProps {
  /** The always-visible trigger text ("Advanced options", "Show more"). */
  summary: ReactNode;
  children: ReactNode;
  /** Uncontrolled initial state. */
  defaultOpen?: boolean;
  /** Controlled state. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
}

/**
 * Progressive disclosure: a button that reveals secondary content with an animated height
 * (grid rows 0fr -> 1fr, interruptible). Closed content is inert, so it is not tabbable or read.
 */
export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  open: controlled,
  onOpenChange,
  className,
}: DisclosureProps) {
  const [inner, setInner] = useState(defaultOpen);
  const open = controlled ?? inner;
  const id = useId();
  const toggle = () => {
    const next = !open;
    if (controlled === undefined) setInner(next);
    onOpenChange?.(next);
  };
  return (
    <div className={cn('disclosure-block', className)} data-open={open}>
      <button
        type="button"
        className="disclosure-block__trigger state-layer"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
      >
        <span className="disclosure-block__summary">{summary}</span>
        <DisclosureChevron open={open} size={18} />
      </button>
      <Collapsible id={id} open={open}>
        <div className="disclosure-block__body">{children}</div>
      </Collapsible>
    </div>
  );
}

export interface AccordionItem {
  id: string;
  summary: ReactNode;
  content: ReactNode;
}

export interface AccordionProps {
  items: ReadonlyArray<AccordionItem>;
  /** Allow several panels open at once (default: one at a time). */
  multiple?: boolean;
  defaultOpenId?: string;
  className?: string;
}

/** A group of disclosures; opening one closes the others unless `multiple`. */
export function Accordion({ items, multiple = false, defaultOpenId, className }: AccordionProps) {
  const [openIds, setOpenIds] = useState<string[]>(defaultOpenId ? [defaultOpenId] : []);
  return (
    <div className={cn('accordion', className)}>
      {items.map((item) => (
        <Disclosure
          key={item.id}
          summary={item.summary}
          open={openIds.includes(item.id)}
          onOpenChange={(next) =>
            setOpenIds((current) =>
              next
                ? multiple
                  ? [...current, item.id]
                  : [item.id]
                : current.filter((id) => id !== item.id),
            )
          }
        >
          {item.content}
        </Disclosure>
      ))}
    </div>
  );
}
