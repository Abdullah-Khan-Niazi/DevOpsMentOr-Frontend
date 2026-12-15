import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';
import { SiteLogo } from '@/shared/components/Logo';
import { Button } from '@/shared/components/Button';
import { Starfield } from '@/shared/components/Starfield';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { getDefaultRouteForUser } from '@/features/auth/utils/rbac';
import './SiteFooter.css';

interface FooterLink {
  label: string;
  to: string;
}

const footerColumns: { heading: string; links: FooterLink[] }[] = [
  {
    heading: 'Learn',
    links: [
      { label: 'Curriculum', to: ROUTES.CURRICULUM },
      { label: 'Pricing', to: ROUTES.PRICING },
      { label: 'For organizations', to: ROUTES.ORGANIZATIONS },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { label: 'Documentation', to: ROUTES.DOCUMENTATION },
      { label: 'FAQ', to: ROUTES.FAQ },
      { label: 'Security', to: ROUTES.SECURITY_TRUST },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About', to: ROUTES.ABOUT },
      { label: 'Careers', to: ROUTES.CAREERS },
      { label: 'Contact', to: ROUTES.CONTACT },
    ],
  },
];

const legalLinks: FooterLink[] = [
  { label: 'Privacy', to: ROUTES.PRIVACY },
  { label: 'Terms', to: ROUTES.TERMS },
];

export function SiteFooter() {
  const { pathname } = useLocation();
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const appHome = isAuthenticated ? getDefaultRouteForUser(user) : null;
  const current = (to: string) => (pathname === to ? ('page' as const) : undefined);

  const scrollTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <footer className="site-footer">
      <Starfield />
      <svg className="site-footer__defs" aria-hidden="true" focusable="false">
        <filter id="site-footer-refract" x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.012 0.02"
            numOctaves="2"
            seed="4"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="14"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </svg>
      <div className="site-footer__inner site-container site-container--wide">
        <div className="site-footer__cta glass-liquid">
          <p className="site-footer__headline">Learn DevOps by running real infrastructure.</p>
          <div className="site-footer__actions">
            {appHome ? (
              <Button href={appHome} variant="primary" size="lg">
                Open dashboard
              </Button>
            ) : (
              <>
                <Button href={ROUTES.SIGNUP} variant="primary" size="lg">
                  Start free
                </Button>
                <Button href={ROUTES.LOGIN} variant="secondary" size="lg">
                  Log in
                </Button>
              </>
            )}
          </div>
        </div>

        <div className="site-footer__main">
          <div className="site-footer__brand">
            <Link to={ROUTES.HOME} className="site-footer__logo" aria-label="DevOpsMentOr home">
              <SiteLogo />
            </Link>
            <p className="site-footer__mission">
              DevOps training for students and universities, built at FAST-NUCES CFD.
            </p>
          </div>

          <nav className="site-footer__columns" aria-label="Footer">
            {footerColumns.map((col) => (
              <div key={col.heading} className="site-footer__col">
                <h2 className="site-footer__col-heading">{col.heading}</h2>
                <ul className="site-footer__col-list">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.to}
                        className="site-footer__link state-layer"
                        aria-current={current(link.to)}
                        data-page-transition={link.to === ROUTES.ABOUT ? 'hyperspace' : undefined}
                      >
                        <span className="site-footer__link-text">{link.label}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
      </div>

      <div className="site-footer__bar">
        <div className="site-footer__bottom site-container site-container--wide">
          <p className="site-footer__copy">© 2026 DevOpsMentOr, FAST-NUCES CFD</p>
          <ul className="site-footer__legal-links">
            {legalLinks.map((link) => (
              <li key={link.label}>
                <Link
                  to={link.to}
                  className="site-footer__link state-layer"
                  aria-current={current(link.to)}
                >
                  <span className="site-footer__link-text">{link.label}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Button variant="secondary" size="sm" iconName="arrow-up" onClick={scrollTop}>
            Back to top
          </Button>
        </div>
      </div>
    </footer>
  );
}
