import { useLayoutEffect, type RefObject } from 'react';
import './scrollFade.css';

interface ScrollEdgesOptions {
  /** Changes whenever the set of scrollable children changes (re-observes them). */
  itemsKey: string;
  /** CSS selector of the selected child; it is kept scrolled into view on mount and on change. */
  activeSelector: string | null;
  /** Extra value that re-triggers the scroll-into-view (for example the current pathname). */
  activeKey?: unknown;
}

/**
 * Horizontal scroller helper for tab bars. Sets `data-overflow-start` / `data-overflow-end`
 * ('true' | 'false') on the element so `scrollFade.css` can fade the clipped edges, and keeps
 * the selected child visible. No React state: attributes are written straight to the DOM.
 */
export function useScrollEdges(
  ref: RefObject<HTMLElement | null>,
  { itemsKey, activeSelector, activeKey }: ScrollEdgesOptions,
) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const max = el.scrollWidth - el.clientWidth;
      const pos = Math.abs(el.scrollLeft);
      el.setAttribute('data-overflow-start', String(max > 1 && pos > 1));
      el.setAttribute('data-overflow-end', String(max > 1 && pos < max - 1));
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    if (typeof ResizeObserver === 'undefined') {
      return () => el.removeEventListener('scroll', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(el);
    Array.from(el.children).forEach((child) => observer.observe(child));
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [ref, itemsKey]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !activeSelector || el.scrollWidth <= el.clientWidth + 1) return;
    const target = el.querySelector<HTMLElement>(activeSelector);
    if (!target) return;
    const max = el.scrollWidth - el.clientWidth;
    const centered = target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2;
    const left = Math.min(Math.max(centered, 0), max);
    if (Math.abs(left - el.scrollLeft) < 1) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left, behavior: reduced ? 'auto' : 'smooth' });
  }, [ref, activeSelector, activeKey, itemsKey]);
}
