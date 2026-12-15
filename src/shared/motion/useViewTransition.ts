import { useCallback, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';

/**
 * View Transitions API wrapper: runs `update` inside `document.startViewTransition` so the browser
 * morphs elements that share a `view-transition-name` (list row -> detail header, card -> drawer,
 * tab indicator, avatar) and cross-fades the rest. Falls back to a plain synchronous update when
 * the API is missing, the user prefers reduced motion, or the tab is hidden.
 *
 * `update` must apply the state change synchronously (it is wrapped in `flushSync`).
 */
/** Longest the page waits for the new view to commit before the transition proceeds. */
const VIEW_TRANSITION_MAX_WAIT_MS = 250;

export function runViewTransition(update: () => void): ViewTransition | null {
  const doc = typeof document !== 'undefined' ? document : null;
  const canAnimate =
    !!doc &&
    typeof doc.startViewTransition === 'function' &&
    doc.visibilityState === 'visible' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!canAnimate || !doc) {
    update();
    return null;
  }
  const root = doc.documentElement;
  root.dataset.viewTransition = 'active';
  const transition = doc.startViewTransition(async () => {
    flushSync(update);
    // Router updates may be scheduled as transitions, so wait for the DOM to change. Never wait on
    // `requestAnimationFrame` here: rendering is suspended while the update callback runs, so rAF does
    // not fire and the browser freezes the page until its 4 second callback timeout. A MutationObserver
    // and a timer both keep running, and the cap keeps a slow (lazy) route from holding the page.
    await new Promise<void>((resolve) => {
      const target = doc.getElementById('root') ?? doc.body;
      const done = () => {
        observer.disconnect();
        window.clearTimeout(cap);
        window.clearTimeout(quiet);
        resolve();
      };
      let quiet = 0;
      const observer = new MutationObserver(() => {
        window.clearTimeout(quiet);
        quiet = window.setTimeout(done, 40);
      });
      observer.observe(target, { childList: true, subtree: true });
      const cap = window.setTimeout(done, VIEW_TRANSITION_MAX_WAIT_MS);
      quiet = window.setTimeout(done, 90);
    });
  });
  const done = () => {
    delete root.dataset.viewTransition;
  };
  transition.finished.then(done, done);
  return transition;
}

/** Stable CSS name for a shared element: `vtName('row', 42)` -> `row-42`. Use in `style`. */
export function vtName(kind: string, id: string | number): { viewTransitionName: string } {
  return { viewTransitionName: `${kind}-${String(id).replace(/[^a-zA-Z0-9_-]/g, '_')}` };
}

/**
 * Same as `useNavigate`, but the route change runs in a view transition. Use for any navigation
 * that has a shared element (row -> detail). Pass `{ transition: false }` to skip.
 */
export function useViewTransitionNavigate() {
  const navigate = useNavigate();
  return useCallback(
    (to: To, options?: NavigateOptions & { transition?: boolean }) => {
      const { transition = true, ...rest } = options ?? {};
      if (!transition) {
        navigate(to, rest);
        return;
      }
      runViewTransition(() => navigate(to, rest));
    },
    [navigate],
  );
}

/** Wrap a local state change (tab, filter, view mode) so it morphs. Returns a stable function. */
export function useViewTransition() {
  return useCallback((update: () => void) => {
    runViewTransition(update);
  }, []);
}

/**
 * Click handler for a router `<Link>` / `<NavLink>` / `<Button href>` that runs the navigation in a
 * view transition. Modified clicks (new tab, download, target) are left to the browser.
 *
 * ```tsx
 * const vtClick = useViewTransitionLink();
 * <NavLink to={item.to} onClick={(e) => vtClick(e, item.to)} />
 * ```
 */
export function useViewTransitionLink() {
  const go = useViewTransitionNavigate();
  return useCallback(
    (event: MouseEvent<HTMLAnchorElement>, to: To) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.currentTarget.target;
      if (target && target !== '_self') return;
      event.preventDefault();
      go(to);
    },
    [go],
  );
}
