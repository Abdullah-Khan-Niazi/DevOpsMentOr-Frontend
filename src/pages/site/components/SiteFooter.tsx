import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';
import { SiteLogo } from '@/shared/components/Logo';
import { Button } from '@/shared/components/Button';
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
    heading: 'Organizations',
    links: [
      { label: 'For universities', to: ROUTES.CONTACT },
      { label: 'For teams', to: ROUTES.CONTACT },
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
  const current = (to: string) => (pathname === to ? ('page' as const) : undefined);

  const scrollTop = () => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <footer className="site-footer">
      <div className="site-footer__inner site-container site-container--wide">
        <div className="site-footer__cta">
          <p className="site-footer__headline">Learn DevOps by running real infrastructure.</p>
          <div className="site-footer__actions">
            <Button href={ROUTES.SIGNUP} variant="primary" size="lg">
              Start free
            </Button>
            <Button href={ROUTES.LOGIN} variant="secondary" size="lg">
              Log in
            </Button>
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
                        className="site-footer__link"
                        aria-current={current(link.to)}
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
                <Link to={link.to} className="site-footer__link" aria-current={current(link.to)}>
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
