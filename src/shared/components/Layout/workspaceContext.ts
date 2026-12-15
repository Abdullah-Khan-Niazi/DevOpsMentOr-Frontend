import { ROUTES } from '@/shared/constants';
import type { AuthUser } from '@/features/auth/types';
import { getDefaultRouteForUser } from '@/features/auth/utils/rbac';

/**
 * Workspace context is derived from the URL, never from localStorage.
 *
 * The URL describes which surface the user is *viewing*. It grants nothing:
 * every org/class API independently verifies roles, org scope, roster
 * membership and class ownership. This keeps tabs, refreshes and the
 * back/forward buttons consistent without creating a second, stale source
 * of authorization.
 */
export type WorkspaceKind = 'personal' | 'org' | 'class' | 'platform';

export function isPlatformAdmin(user: AuthUser | null): boolean {
  const roles = user?.roles ?? [];
  const permissions = user?.permissions ?? [];
  return roles.includes('platform_admin') || permissions.includes('platform.admin.access');
}

/** Per-organization role as returned by `GET /org/my-memberships`. */
export interface WorkspaceMembership {
  role: 'org_admin' | 'professor' | 'org_student';
}

/**
 * Org staff = an org_admin or professor membership in any organization. The
 * memberships list is authoritative (multi-org); the session roles cover the
 * window before the list has loaded.
 */
export function isOrgStaff(
  user: AuthUser | null,
  memberships: readonly WorkspaceMembership[] = [],
): boolean {
  if (memberships.some((membership) => membership.role !== 'org_student')) {
    return true;
  }
  const roles = user?.roles ?? [];
  return roles.includes('org_admin') || roles.includes('professor');
}

export function isOrgStudent(user: AuthUser | null): boolean {
  return (user?.roles ?? []).includes('org_student');
}

/**
 * Shared pages (account, billing, notifications, community, profile) belong to no single
 * workspace: they render inside whichever workspace the user came from, so a professor opening
 * Settings keeps the professor shell and nav instead of dropping into the learner top bar.
 */
const NEUTRAL_PREFIXES = [
  '/settings',
  '/notifications',
  '/announcements',
  '/events',
  '/leaderboard',
  '/achievements',
  '/profile',
] as const;

export function isNeutralPath(pathname: string): boolean {
  return NEUTRAL_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

const LAST_WORKSPACE_KEY = 'workspace:last';

/** Per-tab memory of the last real workspace (sessionStorage: another tab never changes it). */
function readLastWorkspace(): WorkspaceKind | null {
  try {
    const value = sessionStorage.getItem(LAST_WORKSPACE_KEY);
    return value === 'personal' || value === 'org' || value === 'class' || value === 'platform'
      ? value
      : null;
  } catch {
    return null;
  }
}

function rememberWorkspace(kind: WorkspaceKind): void {
  try {
    sessionStorage.setItem(LAST_WORKSPACE_KEY, kind);
  } catch {
    // Private mode: neutral pages fall back to the role default.
  }
}

/** Users who hold staff roles but no learner role have no personal learning workspace. */
function isStaffOnly(user: AuthUser | null): boolean {
  const roles = user?.roles ?? [];
  const staff = roles.includes('org_admin') || roles.includes('professor');
  const learner = roles.includes('org_student') || roles.includes('individual_learner');
  return staff && !learner;
}

/** Derive the active workspace from the route the user is actually on. */
export function resolveWorkspaceKind(pathname: string, user: AuthUser | null): WorkspaceKind {
  // Platform administrators only have the platform surface.
  if (isPlatformAdmin(user)) {
    return 'platform';
  }

  if (isNeutralPath(pathname)) {
    const last = readLastWorkspace();
    if (last && last !== 'platform') return last;
    return isStaffOnly(user) ? 'org' : 'personal';
  }

  let kind: WorkspaceKind;
  if (
    isOrgStudent(user) &&
    (pathname === ROUTES.STUDENT_MY_CLASS || pathname.startsWith('/student/'))
  ) {
    kind = 'class';
  } else if (pathname.startsWith('/org') || pathname.startsWith('/professor')) {
    kind = 'org';
  } else if (pathname.startsWith('/admin')) {
    kind = 'platform';
  } else {
    kind = isStaffOnly(user) && pathname === ROUTES.DASHBOARD ? 'org' : 'personal';
  }
  rememberWorkspace(kind);
  return kind;
}

export type ActiveRole =
  'platform_admin' | 'org_admin' | 'professor' | 'org_student' | 'individual_learner';

/**
 * The role the user is acting as right now: the workspace they are in, narrowed by the roles
 * they hold. Shared pages read this (via `useActiveRole`) to decide what to show. It is a view
 * choice only; every API still authorizes on its own.
 */
export function resolveActiveRole(kind: WorkspaceKind, user: AuthUser | null): ActiveRole {
  const roles = new Set(user?.roles ?? []);
  if (kind === 'platform' || isPlatformAdmin(user)) return 'platform_admin';
  if (kind === 'org') {
    if (roles.has('org_admin')) return 'org_admin';
    if (roles.has('professor')) return 'professor';
  }
  if (kind === 'class' || roles.has('org_student')) {
    if (!roles.has('individual_learner') || kind === 'class') return 'org_student';
  }
  if (roles.has('individual_learner')) return 'individual_learner';
  if (roles.has('org_admin')) return 'org_admin';
  if (roles.has('professor')) return 'professor';
  return 'individual_learner';
}

/** Landing page for each active role. */
export function activeRoleHome(role: ActiveRole): string {
  switch (role) {
    case 'platform_admin':
      return ROUTES.ADMIN_DASHBOARD;
    case 'org_admin':
      return ROUTES.ORG_DASHBOARD;
    case 'professor':
      return ROUTES.PROFESSOR_DASHBOARD;
    default:
      return ROUTES.DASHBOARD;
  }
}

/** Canonical home route for a workspace. */
export function workspaceHome(kind: WorkspaceKind): string {
  switch (kind) {
    case 'org':
      return ROUTES.ORG_DASHBOARD;
    case 'class':
      return ROUTES.STUDENT_MY_CLASS;
    case 'platform':
      return ROUTES.ADMIN_DASHBOARD;
    case 'personal':
    default:
      return ROUTES.DASHBOARD;
  }
}

/** The workspace switcher is only useful when there is more than one place
 * to go, or when the user can still join/create one. */
export function hasMultipleWorkspaces(options: {
  isStaff: boolean;
  hasOrg: boolean;
  hasClass: boolean;
  canCreateOrg: boolean;
  canJoinClass: boolean;
}): boolean {
  const destinations = 1 + (options.isStaff && options.hasOrg ? 1 : 0) + (options.hasClass ? 1 : 0);
  return destinations > 1 || options.canCreateOrg || options.canJoinClass;
}

/** The workspace a user lands in by default; used to pin the shell when the URL is not a real route. */
export function workspaceForUser(user: AuthUser | null): WorkspaceKind {
  const home = getDefaultRouteForUser(user);
  if (home === ROUTES.ADMIN_DASHBOARD) return 'platform';
  if (home === ROUTES.ORG_DASHBOARD || home === ROUTES.PROFESSOR_DASHBOARD) return 'org';
  if (home === ROUTES.STUDENT_MY_CLASS) return 'class';
  return 'personal';
}
