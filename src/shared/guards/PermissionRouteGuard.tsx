import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ErrorState } from '@/shared/components/ErrorState';
import { LoadingState } from '@/shared/components/LoadingState';
import { getDefaultRouteForUser } from '@/features/auth/utils/rbac';
import { useAuthReady } from '@/features/auth/hooks/useAuthBootstrap';
import {
  retrySessionValidation,
  useSessionValidationError,
} from '@/features/auth/hooks/useSessionValidator';
import { useAuthStore } from '@/features/auth/stores/authStore';
import type { GuestPreviewProps } from '@/shared/components/Layout/AppNotFound';
import { AccessRedirect } from './AccessRedirect';
import { holdsAreaRole, loginRedirectUrl } from './accessAreas';

const AppNotFoundPage = lazy(() =>
  import('@/shared/components/Layout/AppNotFound').then((module) => ({
    default: module.AppNotFound,
  })),
);
const GuestPreviewPage = lazy(() =>
  import('@/shared/components/Layout/AppNotFound').then((module) => ({
    default: module.GuestPreview,
  })),
);

function Denied({ guestPreview, isGuest }: { guestPreview?: GuestPreviewProps; isGuest: boolean }) {
  return (
    <Suspense fallback={<LoadingState stages={['Checking your access', 'Opening this page']} />}>
      {isGuest && guestPreview ? <GuestPreviewPage {...guestPreview} /> : <AppNotFoundPage />}
    </Suspense>
  );
}

/** Inline pending state for the access check. Sits in the page slot, never a full-page skeleton. */
function GuardPending() {
  return (
    <div role="status" aria-busy="true" aria-label="Checking access">
      <LoadingState label="Checking access…" />
    </div>
  );
}

function hasAnyRole(required: string | string[], held?: string[]): boolean {
  const userRoles = new Set(held ?? []);
  return (Array.isArray(required) ? required : [required]).some((name) => userRoles.has(name));
}

/**
 * Permission-based route guard (F2). The guarded page chunk is wrapped in a
 * Suspense boundary only after the permission check passes, so unauthorized
 * users never load the admin surface (§04 data-leakage requirements).
 * Accepts a single permission or a list (any-of semantics: the user must
 * hold at least one listed permission, e.g. SCR-F7-04 cohort views).
 *
 * `roles` adds a second, optional any-of role gate for surfaces that are
 * role-specific even when several roles share the same permission (for
 * example an org student's own-class page, which staff also must not open).
 *
 * Denied access never shows the public 404: signed-in users who hold no role for the area get
 * a notice and their own home; everyone else sees the in-shell "Page not found". Guest accounts
 * see `guestPreview` (a locked state with Upgrade) when the page provides one.
 */
export function PermissionRouteGuard({
  permission,
  roles,
  guestPreview,
  children,
}: {
  permission: string | string[];
  roles?: string | string[];
  guestPreview?: GuestPreviewProps;
  children: ReactNode;
}) {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const user = useAuthStore((state) => state.user);
  const ready = useAuthReady();
  const validationError = useSessionValidationError();

  if (!ready) {
    return <GuardPending />;
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to={loginRedirectUrl(location.pathname, location.search)}
        replace
        state={{ from: location }}
      />
    );
  }

  if (!user?.permissions) {
    if (validationError) {
      return <ErrorState error={validationError} onRetry={retrySessionValidation} />;
    }
    return <GuardPending />;
  }

  const isGuest = (user.roles ?? []).includes('guest');
  const required = Array.isArray(permission) ? permission : [permission];
  const allowed = required.some((name) => user.permissions?.includes(name));

  if (!allowed || (roles && !hasAnyRole(roles, user.roles))) {
    if (!holdsAreaRole(location.pathname, user)) {
      return <AccessRedirect to={getDefaultRouteForUser(user)} />;
    }
    return <Denied guestPreview={guestPreview} isGuest={isGuest} />;
  }

  return <>{children}</>;
}

export default PermissionRouteGuard;
