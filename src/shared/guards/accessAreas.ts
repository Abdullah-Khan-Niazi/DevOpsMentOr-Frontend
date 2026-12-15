import type { AuthUser } from '@/features/auth/types';
import { isOrgStaff, isPlatformAdmin } from '@/shared/components/Layout/workspaceContext';
import { ROUTES } from '@/shared/constants';

/** App prefixes that need a session: logged-out visitors are sent to `/login?redirect=...`. */
export const GUARDED_PREFIXES = [
  '/admin',
  '/org',
  '/professor',
  '/dashboard',
  '/learn',
  '/settings',
  '/labs',
  '/leaderboard',
  '/achievements',
  '/profile',
] as const;

function underPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isGuardedPath(pathname: string): boolean {
  return GUARDED_PREFIXES.some((prefix) => underPrefix(pathname, prefix));
}

/** `/login?redirect=<path>` so sign-in returns to where the visitor was headed. */
export function loginRedirectUrl(pathname: string, search = ''): string {
  return `${ROUTES.LOGIN}?redirect=${encodeURIComponent(`${pathname}${search}`)}`;
}

/**
 * Whether the user belongs to the workspace area a path sits in. Paths outside the role-specific
 * areas (`/admin`, `/org`, `/professor`) are open to every signed-in account.
 */
export function holdsAreaRole(pathname: string, user: AuthUser | null): boolean {
  if (underPrefix(pathname, '/admin')) return isPlatformAdmin(user);
  if (underPrefix(pathname, '/org') || underPrefix(pathname, '/professor')) {
    return !isPlatformAdmin(user) && isOrgStaff(user);
  }
  return true;
}
