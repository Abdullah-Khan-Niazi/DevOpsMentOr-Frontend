import { lazy, Suspense } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthReady } from '@/features/auth/hooks/useAuthBootstrap';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { getDefaultRouteForUser } from '@/features/auth/utils/rbac';
import { LogoLoader } from '@/shared/components/LogoLoader';
import { ParticleLogoLoader } from '@/shared/components/ParticleLogoLoader';
import { DashboardSkeleton } from '@/shared/components/Skeleton';
import { AccessRedirect } from '@/shared/guards/AccessRedirect';
import { holdsAreaRole, isGuardedPath, loginRedirectUrl } from '@/shared/guards/accessAreas';

const PublicNotFoundPage = lazy(() => import('@/pages/site/NotFoundPage'));
const AppNotFoundPage = lazy(() =>
  import('@/shared/components/Layout/AppNotFound').then((module) => ({
    default: module.AppNotFound,
  })),
);

const AREA_ROOTS = new Set(['/admin', '/org', '/professor']);

/**
 * Catch-all for paths no route matches.
 *  - Signed out: guarded app prefixes go to `/login?redirect=<path>` (no route disclosure); anything
 *    else gets the public 404.
 *  - Signed in: a bare `/admin`, `/org` or `/professor` opens the role's own home (with a notice
 *    when the account holds no role for that area); every other unknown path renders "Page not
 *    found" inside the role's app shell.
 */
export function NotFoundRoute() {
  const ready = useAuthReady();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const location = useLocation();
  const pathname = location.pathname.length > 1 ? location.pathname.replace(/\/+$/, '') : '/';

  if (!ready) return <LogoLoader fill label="Looking for that page" />;

  if (!isAuthenticated || !user) {
    if (isGuardedPath(pathname)) {
      return <Navigate to={loginRedirectUrl(location.pathname, location.search)} replace />;
    }
    return (
      <Suspense fallback={<ParticleLogoLoader label="Looking for that page" />}>
        <PublicNotFoundPage />
      </Suspense>
    );
  }

  const home = getDefaultRouteForUser(user);
  const holdsArea = holdsAreaRole(pathname, user);
  if (AREA_ROOTS.has(pathname) && holdsArea) return <Navigate to={home} replace />;
  if (!holdsArea) return <AccessRedirect to={home} />;

  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AppNotFoundPage />
    </Suspense>
  );
}

export default NotFoundRoute;
