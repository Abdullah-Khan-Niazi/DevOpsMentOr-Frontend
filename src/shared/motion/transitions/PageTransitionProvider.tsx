/**
 * Site page transitions (mounted once by SiteShell).
 *
 * - Entering /about (in-app link): a pixel dissolve covers the CURRENT page in ink-deep, we wait for the
 *   About chunk, navigate under the fully black overlay, then the cells dissolve away. Direct loads and
 *   back/forward start fully black and dissolve.
 * - Leaving /about: cells turn paper over About, navigate, then dissolve revealing the next page.
 *   Back/forward start fully paper and dissolve.
 * - Footer About link (`data-page-transition="hyperspace"`): canvas warp jump-in that ends on a full black
 *   frame, navigate, then the streaks decelerate to points over black and the canvas fades. No pixels.
 * - prefers-reduced-motion: 200ms opacity crossfade only.
 *
 * API: `usePageTransition()` from './context' gives `navigateWithTransition(to, { via })` and
 * `isTransitioning`. Plain `<Link>` clicks need no API; add `data-page-transition="hyperspace"`
 * to a link to opt into the warp.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import gsap from 'gsap';
import { useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';
import { PageTransitionContext, type PageTransitionApi } from './context';
import { createPixels } from './pixels';
import { createWarp, type WarpState } from './warp';
import './PageTransition.css';

/** Same module as the lazy route in app/routes.tsx, so prefetching warms its chunk. */
const loadAbout = () => import('@/pages/site/AboutPage');
/**
 * Resolves when the About chunk is ready (cap 20s for very slow networks). Navigation waits for it:
 * React Router keeps the old page on screen until a lazy route resolves, so navigating early would
 * leave the cover over a route that has not changed yet.
 */
const aboutReady = (): Promise<unknown> =>
  Promise.race([
    loadAbout().catch(() => undefined),
    new Promise((resolve) => window.setTimeout(resolve, 20000)),
  ]);

const isReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type Tone = 'ink' | 'paper';
type Origin = { x: number; y: number };

const TONE_VAR: Record<Tone, string> = { ink: '--ink-deep', paper: '--paper' };

function createEngine(root: HTMLDivElement) {
  const q = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const fade = q<HTMLDivElement>('.page-transition__fade');
  const pixelCanvas = q<HTMLCanvasElement>('.page-transition__pixels');
  const canvas = q<HTMLCanvasElement>('.page-transition__warp');
  const pixels = createPixels(pixelCanvas);
  const warpState: WarpState = { speed: 0.15, dim: 0 };
  const warp = createWarp(canvas, warpState);
  let tl: gsap.core.Timeline | null = null;
  let busy = false;
  let token = 0;

  const css = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const colour = (tone: Tone) => css(TONE_VAR[tone]) || (tone === 'ink' ? '#000' : '#fff');

  const show = (block: boolean) => {
    gsap.set(root, { opacity: 1 });
    root.style.visibility = 'visible';
    root.dataset.blocking = String(block);
    busy = true;
  };
  const hide = () => {
    token++;
    tl?.kill();
    tl = null;
    pixels.clear();
    warp.stop();
    root.style.visibility = 'hidden';
    root.dataset.blocking = 'false';
    gsap.set([fade, pixelCanvas, canvas], { opacity: 0 });
    busy = false;
  };
  const start = (vars?: gsap.TimelineVars) => {
    tl?.kill();
    tl = gsap.timeline(vars);
    return tl;
  };
  const fadeTo = (tone: Tone, from: number, to: number, onComplete?: () => void) => {
    fade.style.background = `var(${TONE_VAR[tone]})`;
    gsap.set(fade, { opacity: from });
    start({ onComplete }).to(fade, { opacity: to, duration: 0.2, ease: 'none' });
  };

  return {
    get busy() {
      return busy;
    },
    destroy() {
      hide();
      pixels.destroy();
    },
    /** Cells lift and turn `tone` over the current page; onDone fires once fully covered. */
    cover(tone: Tone, origin: Origin | undefined, onDone: () => void) {
      hide();
      show(true);
      if (isReduced()) return fadeTo(tone, 0, 1, onDone);
      gsap.set(pixelCanvas, { opacity: 1 });
      pixels.run(
        'cover',
        colour(tone),
        { duration: 0.9, origin, flash: css('--pearl-100') || '#fff' },
        onDone,
      );
    },
    /**
     * Start fully covered in `tone` (idempotent if already covered, so there is no flicker), wait for
     * `ready`, then dissolve the cells away to reveal the page beneath.
     */
    reveal(tone: Tone, ready: Promise<unknown>, origin?: Origin) {
      const mine = ++token;
      tl?.kill();
      warp.stop();
      show(false);
      if (isReduced()) {
        gsap.set([pixelCanvas, canvas], { opacity: 0 });
        fade.style.background = `var(${TONE_VAR[tone]})`;
        gsap.set(fade, { opacity: 1 });
        const t = start({ onComplete: hide, paused: true });
        t.to(fade, { opacity: 0, duration: 0.2, ease: 'none' });
        void ready.then(() => t.play());
        return;
      }
      gsap.set(fade, { opacity: 0 });
      gsap.set(pixelCanvas, { opacity: 1 });
      const c = colour(tone);
      pixels.fill(c);
      void ready.then(() => {
        if (mine !== token) return;
        pixels.run('uncover', c, { duration: 0.8, origin, flash: c }, hide);
      });
    },
    hyperIn(onDone: () => void) {
      hide();
      show(true);
      if (isReduced()) return fadeTo('ink', 0, 1, onDone);
      Object.assign(warpState, { speed: 0.15, dim: 0 });
      gsap.set(canvas, { opacity: 1 });
      warp.start();
      // Ends on a full black frame (dim 1), so About can render beneath unseen.
      start({ onComplete: onDone })
        .to(warpState, { dim: 1, duration: 0.9, ease: 'power1.in' }, 0)
        .to(warpState, { speed: 14, duration: 0.9, ease: 'expo.in' }, 0);
    },
    hyperOut(ready: Promise<unknown>) {
      tl?.kill();
      pixels.clear();
      show(false);
      gsap.set([fade, pixelCanvas], { opacity: 0 });
      if (isReduced()) {
        warp.stop();
        gsap.set(canvas, { opacity: 0 });
        fadeTo('ink', 1, 0, hide);
        tl?.pause();
        void ready.then(() => tl?.play());
        return;
      }
      // Hold the black frame; About renders beneath, streaks decelerate to points, then fade.
      Object.assign(warpState, { speed: 14, dim: 1 });
      gsap.set(canvas, { opacity: 1 });
      warp.start();
      const t = start({ onComplete: hide, paused: true });
      void ready.then(() => t.play());
      t.to(warpState, { speed: 0.15, duration: 0.9, ease: 'expo.out' }, 0).to(
        canvas,
        { opacity: 0, duration: 0.35, ease: 'power1.in' },
        0.8,
      );
    },
    cancel: hide,
  };
}

type Engine = ReturnType<typeof createEngine>;

function samePage(url: URL) {
  return url.pathname === window.location.pathname && url.search === window.location.search;
}

export function PageTransitionProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const rootRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const prevPath = useRef(pathname);
  const pending = useRef<{ hyper: boolean; out: boolean; enter: boolean; origin?: Origin }>({
    hyper: false,
    out: false,
    enter: false,
  });
  const safety = useRef<number | undefined>(undefined);
  const [isTransitioning, setTransitioning] = useState(false);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const engine = createEngine(root);
    engineRef.current = engine;
    // Fresh load / reload on About: start fully black (before first paint), then dissolve.
    if (window.location.pathname === ROUTES.ABOUT) engine.reveal('ink', aboutReady());
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Route change: pick the right entry/exit sequence.
  useLayoutEffect(() => {
    const prev = prevPath.current;
    if (prev === pathname) return;
    prevPath.current = pathname;
    window.clearTimeout(safety.current);
    const engine = engineRef.current;
    if (!engine) return;
    const p = pending.current;
    if (pathname === ROUTES.ABOUT) {
      if (p.hyper) engine.hyperOut(aboutReady());
      else engine.reveal('ink', p.enter ? Promise.resolve() : aboutReady(), p.origin);
    } else if (prev === ROUTES.ABOUT) {
      // Planned (in-app link) or back/forward: both start fully paper, then dissolve.
      engine.reveal('paper', Promise.resolve(), p.origin);
    } else {
      engine.cancel();
    }
    p.hyper = false;
    p.out = false;
    p.enter = false;
    p.origin = undefined;
    setTransitioning(false);
  }, [pathname]);

  const navigateWithTransition = useCallback<PageTransitionApi['navigateWithTransition']>(
    (to, opts) => {
      const engine = engineRef.current;
      const url = new URL(to, window.location.href);
      const target = url.pathname + url.search + url.hash;
      if (!engine || engine.busy || samePage(url)) {
        navigate(target);
        return;
      }
      const onAbout = window.location.pathname === ROUTES.ABOUT;
      // If the route never changes (guarded route, redirect), recover instead of staying covered.
      const arm = (kind: 'hyper' | 'out' | 'enter') => {
        pending.current[kind] = true;
        pending.current.origin = opts?.origin;
        setTransitioning(true);
        navigate(target);
        safety.current = window.setTimeout(() => {
          pending.current = { hyper: false, out: false, enter: false };
          setTransitioning(false);
          if (kind === 'hyper') engine.hyperOut(Promise.resolve());
          else engine.reveal(kind === 'out' ? 'paper' : 'ink', Promise.resolve());
        }, 8000);
      };
      if (opts?.via === 'footer-hyperspace' && url.pathname === ROUTES.ABOUT && !onAbout) {
        setTransitioning(true);
        // Keep cruising through hyperspace (black, streaks at speed) until About's code is in.
        const ready = aboutReady();
        engine.hyperIn(() => void ready.then(() => arm('hyper')));
      } else if (onAbout && url.pathname !== ROUTES.ABOUT) {
        setTransitioning(true);
        engine.cover('paper', opts?.origin, () => arm('out'));
      } else if (!onAbout && url.pathname === ROUTES.ABOUT) {
        // Cover the current page first; About only renders once everything is black.
        setTransitioning(true);
        const ready = aboutReady();
        engine.cover('ink', opts?.origin, () => void ready.then(() => arm('enter')));
      } else {
        navigate(target);
      }
    },
    [navigate],
  );

  // Capture-phase interception of internal link clicks (runs before React Router's handler).
  const apiRef = useRef(navigateWithTransition);
  useEffect(() => {
    apiRef.current = navigateWithTransition;
  }, [navigateWithTransition]);

  // Warm the About chunk as soon as intent shows on any About link.
  useEffect(() => {
    const warm = (event: Event) => {
      const a = (event.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (a && a.origin === window.location.origin && a.pathname === ROUTES.ABOUT) void loadAbout();
    };
    document.addEventListener('pointerenter', warm, true);
    document.addEventListener('focusin', warm);
    return () => {
      document.removeEventListener('pointerenter', warm, true);
      document.removeEventListener('focusin', warm);
    };
  }, []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.(
        'a[href]',
      ) as HTMLAnchorElement | null;
      if (
        !anchor ||
        (anchor.target && anchor.target !== '_self') ||
        anchor.hasAttribute('download')
      )
        return;
      if (anchor.origin !== window.location.origin) return;
      const url = new URL(anchor.href);
      if (samePage(url)) return;
      const engine = engineRef.current;
      const hyper = anchor.dataset.pageTransition === 'hyperspace' && url.pathname === ROUTES.ABOUT;
      const leavingAbout =
        window.location.pathname === ROUTES.ABOUT && url.pathname !== ROUTES.ABOUT;
      const enteringAbout =
        window.location.pathname !== ROUTES.ABOUT && url.pathname === ROUTES.ABOUT;
      if (!hyper && !leavingAbout && !enteringAbout) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (engine?.busy) return;
      apiRef.current(url.pathname + url.search + url.hash, {
        ...(hyper ? { via: 'footer-hyperspace' as const } : {}),
        origin: { x: event.clientX, y: event.clientY },
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  const value = useMemo<PageTransitionApi>(
    () => ({ isTransitioning, navigateWithTransition }),
    [isTransitioning, navigateWithTransition],
  );

  return (
    <PageTransitionContext.Provider value={value}>
      {children}
      <div ref={rootRef} className="page-transition" aria-hidden="true" data-blocking="false">
        <div className="page-transition__fade" />
        <canvas className="page-transition__pixels" />
        <canvas className="page-transition__warp" />
      </div>
    </PageTransitionContext.Provider>
  );
}
