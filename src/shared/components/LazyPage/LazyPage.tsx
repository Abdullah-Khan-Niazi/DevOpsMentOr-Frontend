import { Suspense, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { LogoLoader } from '@/shared/components/LogoLoader';
import { RouteErrorBoundary } from './RouteErrorBoundary';

export interface LazyPageProps {
  children: ReactNode;
  /** Optional layout-matching skeleton; without it the route shows the logo loader. */
  skeleton?: ReactNode;
  /** What the logo loader says while the page loads ("Loading leaderboard"). */
  loadingLabel?: string;
}

/** Route wrapper for lazy pages: Suspense with a skeleton (default: logo loader) plus a route error boundary. */
export function LazyPage({ children, skeleton, loadingLabel = 'Opening the page' }: LazyPageProps) {
  const { pathname } = useLocation();
  return (
    <RouteErrorBoundary resetKey={pathname}>
      <Suspense fallback={skeleton ?? <LogoLoader fill label={loadingLabel} />}>
        {children}
      </Suspense>
    </RouteErrorBoundary>
  );
}
