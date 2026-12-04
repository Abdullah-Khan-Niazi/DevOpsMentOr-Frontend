import { useEffect, type RefObject } from 'react';

const HIDDEN_ATTR = 'data-site-header-hidden';
const PEEK_ATTR = 'data-site-header-peek';
/** Pointer within this many px of the top reveals the header; it hides again past `PEEK_OUT`. */
const PEEK_IN = 64;
const PEEK_OUT = 140;

/**
 * Opt-in: while `ref`'s element fills the screen (its scene is playing) the site header slides out
 * of view and stays out, even with the pointer at the top edge. It returns when the element is
 * exited, or when keyboard focus enters the header (CSS `:focus-within`). Toggles `data-site-header-hidden` / `data-site-header-peek` on <html>; the
 * styling lives in SiteHeader.css, so pages that do not use this hook are unaffected.
 */
export function useHideSiteHeader(ref: RefObject<HTMLElement | null>, enabled = true) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const root = document.documentElement;
    let raf = 0;

    const check = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      // Hidden for the whole sequence: from when the stage fills most of the screen on the way in
      // until it is mostly gone on the way out (both directions).
      const vh = window.innerHeight;
      const inScene = rect.top <= vh * 0.35 && rect.bottom >= vh * 0.65;
      if (inScene) root.setAttribute(HIDDEN_ATTR, '');
      else root.removeAttribute(HIDDEN_ATTR);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    check();

    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (raf) cancelAnimationFrame(raf);
      root.removeAttribute(HIDDEN_ATTR);
    };
  }, [ref, enabled]);
}

const DARK_ATTR = 'data-site-header-dark';

/**
 * Opt-in: gives the site header its black variant (ink-deep surface, pearl text and logo) for as
 * long as the calling page is mounted. Toggles `data-site-header-dark` on <html>; styling lives in
 * SiteHeader.css.
 */
export function useDarkSiteHeader(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.setAttribute(DARK_ATTR, '');
    // Immersive pages keep the bar away; a pointer at the top edge peeks it back (page-wide).
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const has = root.hasAttribute(PEEK_ATTR);
      if (event.clientY <= PEEK_IN && !has) root.setAttribute(PEEK_ATTR, '');
      else if (event.clientY > PEEK_OUT && has) root.removeAttribute(PEEK_ATTR);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      root.removeAttribute(DARK_ATTR);
      root.removeAttribute(PEEK_ATTR);
    };
  }, [enabled]);
}
