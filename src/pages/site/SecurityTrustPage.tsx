import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';
import { useScrollReveal } from './hooks';
import { SiteLayout } from './components/SiteLayout';
import { SiteSpineList, type SiteSpineItem } from './components/SiteSpineList';
import './SecurityTrustPage.css';

// ─── Verbatim Non-Functional Requirements Copy (§5.8.2) ──────────────────────
// Pulled directly from real NFRs per contract §5.8.2 — not rewritten into marketing copy.
const SECURITY_NFR_ITEMS: SiteSpineItem[] = [
  {
    label: 'Transport security',
    description: 'TLS 1.2+ enforced on all connections',
  },
  {
    label: 'Container isolation',
    description: 'Non-root privileges, ephemeral pods, automatic teardown',
  },
  {
    label: 'Tenant boundaries',
    description: 'Kubernetes namespace-level isolation',
  },
  {
    label: 'Input validation',
    description: 'Schema validation (Zod) on all API payloads',
  },
  {
    label: 'Session management',
    description: 'JWT-based auth, Redis-backed revocation',
  },
];

export default function SecurityTrustPage() {
  const headerRevealRef = useScrollReveal();
  const spineRevealRef = useScrollReveal();
  const closingRevealRef = useScrollReveal();

  return (
    <SiteLayout>
      <div className="sec-page">
        {/* ── §5.8.1 Header Section ───────────────────────────────────────── */}
        <section className="sec-header-section site-section--void" aria-labelledby="sec-headline">
          <div className="site-container">
            <div className="site-reveal" ref={headerRevealRef}>
              <h1 id="sec-headline" className="sec-headline">
                Security & Trust
              </h1>
            </div>
          </div>
        </section>

        {/* ── §5.8.2 Definition List With Visual Spine ───────────────────── */}
        <section
          className="sec-spine-section site-section--base"
          aria-label="Security non-functional requirements"
        >
          <div className="site-container">
            <div className="site-reveal" ref={spineRevealRef}>
              <SiteSpineList items={SECURITY_NFR_ITEMS} />
            </div>
          </div>
        </section>

        {/* ── §5.8.4 Closing Section (Plain Text Link Only, NO CTA Button) ── */}
        <section className="sec-closing-section site-section--void" aria-label="Security questions">
          <div className="site-container sec-closing-inner">
            <div className="site-reveal" ref={closingRevealRef}>
              <p className="sec-closing-text">
                Questions about deployment security?{' '}
                <Link to={ROUTES.CONTACT} className="sec-contact-link">
                  Contact us.
                </Link>
              </p>
            </div>
          </div>
        </section>
      </div>
    </SiteLayout>
  );
}
