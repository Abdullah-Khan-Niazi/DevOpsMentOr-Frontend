import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/shared/components/Button';
import { Icon } from '@/shared/components/Icon';
import { ROUTES } from '@/shared/constants';
import { SiteLogo } from '@/shared/components/Logo';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { getDefaultRouteForUser } from '@/features/auth/utils/rbac';
import {
  UnderlineIndicator,
  usePendingNavTarget,
  useSlidingIndicator,
} from '@/shared/components/TabRow';
import './SiteHeader.css';

// §3.1 — Floating, Compact, Shrinking Header
// Default (top):   transparent, 64px height, no border/shadow (compact)
// On scroll >80px: frosted glass (token bg + backdrop-filter), 64px height,
//                  bottom border --color-border-subtle. The ONE sanctioned glassmorphism use.
// Scroll direction: hides past 600px scrolled-down, reappears instantly on scroll-up.
// Nav: three-zone layout: logo left / nav true-center / actions right.
// Mobile (<768px): logo left, 3-line icon button right, slide-in panel (solid --color-bg-base,
//                  no blur, 48px min tap targets).

const navItems = [
  { label: 'Home', href: ROUTES.HOME },
  { label: 'Curriculum', href: ROUTES.CURRICULUM },
  { label: 'Pricing', href: ROUTES.PRICING },
  { label: 'About', href: ROUTES.ABOUT },
];

export function SiteHeader() {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const lastScrollY = useRef(0);
  const ticking = useRef(false);
  const navRef = useRef<HTMLElement>(null);
  const [pending, setPending] = usePendingNavTarget();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  // A signed-in visitor gets a way back into the app instead of "Log in" / "Start free".
  const appHome = isAuthenticated ? getDefaultRouteForUser(user) : null;

  const isRouteItem = (href: string) =>
    href === ROUTES.HOME
      ? location.pathname === ROUTES.HOME
      : location.pathname === href || location.pathname.startsWith(`${href}/`);
  // Selection follows the click right away; the route may still be loading its chunk.
  const isActiveItem = (href: string) => (pending ? pending === href : isRouteItem(href));
  const activeHref = navItems.find((item) => isActiveItem(item.href))?.href ?? null;
  const indicator = useSlidingIndicator(
    navRef,
    activeHref ? `a[data-nav-to="${CSS.escape(activeHref)}"]` : null,
    location.pathname,
  );

  // A clicked nav link keeps focus after the route changes; drop it so it cannot hold the bar open
  // (keyboard users keep their place: only pointer-given focus is cleared).
  useEffect(() => {
    const el = document.activeElement;
    if (el instanceof HTMLElement && navRef.current?.closest('header')?.contains(el)) {
      if (!el.matches(':focus-visible')) el.blur();
    }
  }, [location.pathname]);

  useEffect(() => {
    function handleScroll() {
      if (ticking.current) return;
      ticking.current = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 80);
        // Immersive pages (About sets data-site-header-dark) keep the bar hidden past the top in
        // both directions: programmatic snap/autoplay scrolls must not pop it back in. It returns
        // via the pointer-at-top peek or keyboard focus (SiteHeader.css).
        const immersive = document.documentElement.hasAttribute('data-site-header-dark');
        // Otherwise: hide on scroll-down past 600px, show immediately on scroll-up
        if (immersive ? y > 80 : y > 600 && y > lastScrollY.current) {
          setHidden(true);
        } else {
          setHidden(false);
        }
        lastScrollY.current = y;
        ticking.current = false;
      });
    }

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll while the mobile panel is open
  useEffect(() => {
    if (!mobileOpen) return;
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = original;
    };
  }, [mobileOpen]);

  // Escape closes the mobile panel
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const closeMobile = () => setMobileOpen(false);

  return (
    <header
      className={[
        'site-header',
        scrolled ? 'site-header--scrolled' : '',
        hidden ? 'site-header--hidden' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      role="banner"
    >
      <div className="site-header__inner site-container site-container--wide">
        {/* Logo */}
        <Link to={ROUTES.HOME} className="site-header__logo" aria-label="DevOpsMentOr home">
          <SiteLogo />
        </Link>

        {/* Desktop nav — true horizontal center */}
        <nav ref={navRef} className="site-header__nav" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = isActiveItem(item.href);
            return (
              <Link
                key={item.label}
                to={item.href}
                data-nav-to={item.href}
                className={`site-header__nav-item ${active ? 'site-header__nav-item--active' : ''}`}
                aria-current={isRouteItem(item.href) ? 'page' : undefined}
                onClick={(event) => {
                  if (!event.metaKey && !event.ctrlKey && !event.shiftKey) setPending(item.href);
                }}
              >
                {item.label}
              </Link>
            );
          })}
          <UnderlineIndicator indicator={indicator} className="site-header__nav-indicator" />
        </nav>

        {/* Auth CTAs */}
        <div className="site-header__actions">
          {appHome ? (
            <Button href={appHome} variant="primary" size="sm">
              Open dashboard
            </Button>
          ) : (
            <>
              <Button href={ROUTES.LOGIN} variant="ghost" size="sm">
                Log in
              </Button>
              <Button href={ROUTES.SIGNUP} variant="primary" size="sm">
                Start free
              </Button>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          className="site-header__menu-toggle"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          aria-controls="site-mobile-menu"
          onClick={() => setMobileOpen((v) => !v)}
        >
          <span className="site-header__menu-bar" />
          <span className="site-header__menu-bar" />
          <span className="site-header__menu-bar" />
        </button>
      </div>

      {/* Mobile slide-in panel */}
      <div
        id="site-mobile-menu"
        className={`site-mobile-menu ${mobileOpen ? 'site-mobile-menu--open' : ''}`}
        inert={!mobileOpen}
      >
        <div className="site-mobile-menu__inner">
          <div className="site-mobile-menu__header">
            <SiteLogo />
            <button
              type="button"
              className="site-mobile-menu__close"
              aria-label="Close menu"
              onClick={closeMobile}
            >
              <Icon name="x" size={24} />
            </button>
          </div>
          <nav className="site-mobile-menu__nav" aria-label="Mobile navigation">
            <div className="site-mobile-menu__group">
              {navItems.map((item) => {
                const active = isActiveItem(item.href);
                return (
                  <Link
                    key={item.label}
                    to={item.href}
                    className={`site-mobile-menu__link ${active ? 'site-mobile-menu__link--active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={closeMobile}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
          <div className="site-mobile-menu__footer flex flex-col gap-2">
            {appHome ? (
              <Button
                href={appHome}
                variant="primary"
                className="w-full justify-center"
                size="md"
                onClick={closeMobile}
              >
                Open dashboard
              </Button>
            ) : (
              <>
                <Button
                  href={ROUTES.LOGIN}
                  variant="ghost"
                  className="w-full justify-center"
                  size="md"
                  onClick={closeMobile}
                >
                  Log in
                </Button>
                <Button
                  href={ROUTES.SIGNUP}
                  variant="primary"
                  className="w-full justify-center"
                  size="md"
                  onClick={closeMobile}
                >
                  Start free
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
