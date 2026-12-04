import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { SiteLogo } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import '../styles/certificates.css';

// SCR-F7-05 §09: minimal standalone layout for certificate verification —
// centered card, brand logo, no navigation, no authentication links. Safe to
// embed in LinkedIn or resume links.

interface MinimalVerificationLayoutProps {
  children: ReactNode;
}

export function MinimalVerificationLayout({ children }: MinimalVerificationLayoutProps) {
  return (
    <div className="verify-shell">
      <main className="verify-shell__inner">
        <Link
          to={ROUTES.HOME}
          className="verify-shell__brand state-layer"
          aria-label="DevOps Mentor home"
        >
          <SiteLogo />
        </Link>
        {children}
      </main>
    </div>
  );
}

export default MinimalVerificationLayout;
