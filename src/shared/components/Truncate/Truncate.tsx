import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from 'react';
import { cn } from '@/shared/utils';
import './Truncate.css';

export interface TruncateProps {
  children: ReactNode;
  /** Element to render (default `span`). It becomes `display: block`, so it needs a width to
   *  shrink against: put it in a flex / grid child (`min-w-0`) or a fixed-width cell. */
  as?: ElementType;
  className?: string;
  /** Full text for the native tooltip when the content is cut. Defaults to the text content. */
  title?: string;
}

/**
 * Single-line ellipsis with a native tooltip, shown only while the text is actually cut.
 * The overflow check runs on hover / focus (never on every render), so a long table of these
 * costs nothing.
 */
export function Truncate({ children, as: Tag = 'span', className, title }: TruncateProps) {
  const ref = useRef<HTMLElement>(null);
  const [tip, setTip] = useState<string | undefined>(undefined);
  const check = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setTip(el.scrollWidth > el.clientWidth ? (title ?? el.textContent ?? undefined) : undefined);
  }, [title]);
  return (
    <Tag
      ref={ref}
      className={cn('truncate-line', className)}
      title={tip}
      onPointerEnter={check}
      onFocus={check}
    >
      {children}
    </Tag>
  );
}

export interface MiddleEllipsisProps {
  text: string;
  /** Characters kept visible at the end. `auto` keeps the extension of a filename, the domain of an
   *  email, otherwise the last 6 characters of an id. */
  keep?: 'auto' | number;
  className?: string;
}

function splitTail(text: string, keep: 'auto' | number): [string, string] {
  if (typeof keep === 'number') {
    const n = Math.min(Math.max(keep, 0), Math.max(text.length - 1, 0));
    return n === 0 ? [text, ''] : [text.slice(0, -n), text.slice(-n)];
  }
  const at = text.lastIndexOf('@');
  if (at > 0) return [text.slice(0, at), text.slice(at)];
  const dot = text.lastIndexOf('.');
  if (dot > 0 && text.length - dot <= 8) {
    const from = Math.max(0, dot - 3);
    return [text.slice(0, from), text.slice(from)];
  }
  return text.length > 12 ? [text.slice(0, -6), text.slice(-6)] : [text, ''];
}

/** Shortens the middle of a filename / email / id so the part people look for stays visible. */
export function MiddleEllipsis({ text, keep = 'auto', className }: MiddleEllipsisProps) {
  const [head, tail] = splitTail(text, keep);
  return (
    <span className={cn('mid-ellipsis', className)} title={text}>
      <span className="mid-ellipsis__head">{head}</span>
      {tail ? <span className="mid-ellipsis__tail">{tail}</span> : null}
    </span>
  );
}

export interface ClampProps {
  children: ReactNode;
  /** Visible lines before the ellipsis (default 3). */
  lines?: number;
  moreLabel?: string;
  lessLabel?: string;
  className?: string;
}

/**
 * Multi-line clamp with progressive disclosure: the "Show more" control only exists while the
 * text really overflows (re-measured on resize) and toggles the clamp.
 */
export function Clamp({
  children,
  lines = 3,
  moreLabel = 'Show more',
  lessLabel = 'Show less',
  className,
}: ClampProps) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el || el.dataset.expanded === 'true') return;
    setOverflowing(el.scrollHeight - el.clientHeight > 1);
  }, []);

  useLayoutEffect(() => {
    measure();
  }, [measure, children, lines]);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure]);

  return (
    <div className={cn('clamp-wrap', className)}>
      <div
        ref={ref}
        id={id}
        className="clamp"
        data-expanded={expanded ? 'true' : undefined}
        style={{ '--clamp-lines': lines } as CSSProperties}
      >
        {children}
      </div>
      {overflowing || expanded ? (
        <button
          type="button"
          className="clamp__toggle hit-area"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? lessLabel : moreLabel}
        </button>
      ) : null}
    </div>
  );
}
