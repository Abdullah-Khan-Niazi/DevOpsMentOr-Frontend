import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { MAIN_CONTENT_ID } from '@/shared/components/SkipLink';

const MAX_FRAMES = 60;

/**
 * Focus management on navigation. The page content is replaced on every route change, so the
 * control that started the navigation (a Fab action, a row link) is unmounted and focus would
 * fall to `<body>`. When that happens, `<main id="main-content" tabIndex={-1}>` takes focus
 * (without scrolling) and is named after the page title so screen readers announce where the
 * user landed. A control that survives the navigation (the sidebar link just used) keeps focus.
 * Query-string and hash changes are not navigations to a new page and are ignored.
 */
export function RouteFocus() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;

    let frame = 0;
    let handle = 0;
    const tryFocus = () => {
      const active = document.activeElement;
      const focusLost =
        !active ||
        active === document.body ||
        active === document.documentElement ||
        !active.isConnected;
      if (!focusLost) return;
      const main = document.getElementById(MAIN_CONTENT_ID);
      if (main) {
        const title = document.title.split(' · ')[0]?.trim();
        if (title) main.setAttribute('aria-label', title);
        main.focus({ preventScroll: true });
        return;
      }
      // Lazy pages mount their own `<main>` a moment later.
      if (frame++ < MAX_FRAMES) handle = window.requestAnimationFrame(tryFocus);
    };
    handle = window.requestAnimationFrame(tryFocus);
    return () => window.cancelAnimationFrame(handle);
  }, [pathname]);

  return null;
}
