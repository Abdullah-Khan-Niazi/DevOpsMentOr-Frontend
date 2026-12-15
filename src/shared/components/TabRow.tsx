import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Icon, type IconName } from '@/shared/components/Icon';
import { cn } from '@/shared/utils';
import { useScrollEdges } from './TabSwitcher/useScrollEdges';
import './TabRow.css';

export interface TabItem {
  id: string;
  label: string;
}

interface TabRowProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
}

export interface Indicator {
  left: number;
  width: number;
}

/**
 * Measures the element matching `selector` inside `containerRef` and keeps the result in sync
 * with layout changes (ResizeObserver on the container). Returns null when nothing matches.
 */
export function useSlidingIndicator(
  containerRef: RefObject<HTMLElement | null>,
  selector: string | null,
  /** Extra value that forces a re-measure when it changes (for example the current pathname). */
  remeasureKey?: unknown,
): Indicator | null {
  const [indicator, setIndicator] = useState<Indicator | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const measure = () => {
      const target = selector ? container.querySelector<HTMLElement>(selector) : null;
      setIndicator((prev) => {
        if (!target) return null;
        const next = { left: target.offsetLeft, width: target.offsetWidth };
        return prev && prev.left === next.left && prev.width === next.width ? prev : next;
      });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [containerRef, selector, remeasureKey]);

  return indicator;
}

/**
 * Optimistic navigation target. Route changes can wait on a lazy chunk (navigation runs in a
 * transition), so the indicator follows the click right away instead of after the next page
 * has loaded. Cleared when the location changes, or after a timeout if navigation never lands.
 */
export function usePendingNavTarget(): [string | null, (to: string | null) => void] {
  const { pathname } = useLocation();
  // The target only counts while we are still on the page it was clicked from.
  const [state, setState] = useState<{ to: string; from: string } | null>(null);
  const pending = state && state.from === pathname ? state.to : null;

  useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setState(null), 4000);
    return () => window.clearTimeout(timer);
  }, [pending]);

  const setPending = useCallback(
    (to: string | null) => setState(to ? { to, from: pathname } : null),
    [pathname],
  );

  return [pending, setPending];
}

/**
 * Sliding underline. Compositor-only: a 100px bar positioned with translateX and sized with
 * scaleX, so it stays smooth while the next route mounts on the main thread. It only transitions
 * after its first placement (`data-ready`), so it never slides in from x = 0 on mount.
 */
export function UnderlineIndicator({
  indicator,
  className,
}: {
  indicator: Indicator | null;
  className?: string;
}) {
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    if (indicator && !ready) {
      const frame = window.requestAnimationFrame(() => setReady(true));
      return () => window.cancelAnimationFrame(frame);
    }
    return undefined;
  }, [indicator, ready]);

  if (!indicator) return null;
  return (
    <span
      aria-hidden="true"
      className={cn('tab-row__indicator', className)}
      data-ready={ready ? 'true' : 'false'}
      style={{
        transform: `translateX(${indicator.left}px) scaleX(${indicator.width / 100})`,
      }}
    />
  );
}

/**
 * @deprecated In-page switches use `TabSwitcher`; the top bar uses `TabRowNav`.
 * Kept until every owner migrates (F1b removes it from the barrel).
 */
export function TabRow({ items, activeId, onChange }: TabRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const indicator = useSlidingIndicator(
    rowRef,
    items.length > 0 ? `[data-tab-id="${CSS.escape(activeId)}"]` : null,
  );

  return (
    <div ref={rowRef} role="tablist" className="tab-row tab-row--inline">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          data-tab-id={item.id}
          onClick={() => onChange(item.id)}
          aria-selected={item.id === activeId}
          role="tab"
          className="tab-row__item state-layer"
        >
          <span className="tab-row__label">{item.label}</span>
        </button>
      ))}
      <UnderlineIndicator indicator={indicator} />
    </div>
  );
}

export interface TabRowNavItem {
  to: string;
  label: string;
  end?: boolean;
  /** Icon shown ABOVE the label (LinkedIn style, at every width); filled on the active route. */
  icon: IconName;
  /** Greyed out, not focusable by pointer, `aria-disabled`. */
  disabled?: boolean;
}

interface TabRowNavProps {
  items: TabRowNavItem[];
  ariaLabel: string;
  className?: string;
}

/**
 * Route navigation for the top bar: icon stacked above the label at all widths, a sliding
 * underline (spatial-default spring) under the active route, a filled icon when selected,
 * and the shared state layer (hover .08 / pressed .12, selected .08 / .14 / .20).
 */
export function TabRowNav({ items, ariaLabel, className }: TabRowNavProps) {
  const navRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const [pending, setPending] = usePendingNavTarget();
  const indicator = useSlidingIndicator(
    navRef,
    pending ? `a[data-nav-to="${CSS.escape(pending)}"]` : 'a[aria-current="page"]',
    pathname,
  );
  // Clipped bars fade their edges and keep the active route in view.
  useScrollEdges(navRef, {
    itemsKey: items.map((item) => item.to).join('|'),
    activeSelector: pending ? `a[data-nav-to="${CSS.escape(pending)}"]` : 'a[aria-current="page"]',
    activeKey: pathname,
  });

  return (
    <nav ref={navRef} aria-label={ariaLabel} className={cn('tab-row tab-row--nav', className)}>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          aria-disabled={item.disabled || undefined}
          tabIndex={item.disabled ? -1 : undefined}
          data-nav-to={item.to}
          data-pending={pending === item.to || undefined}
          onClick={(event) => {
            if (item.disabled) {
              event.preventDefault();
              return;
            }
            if (!event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
              setPending(item.to);
            }
          }}
          className="tab-row__item tab-row__item--stacked state-layer"
        >
          {({ isActive }) => (
            <>
              <Icon
                name={item.icon}
                size={22}
                selected={pending ? pending === item.to : isActive}
              />
              <span className="tab-row__label">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
      <UnderlineIndicator indicator={indicator} />
    </nav>
  );
}

export default TabRow;
