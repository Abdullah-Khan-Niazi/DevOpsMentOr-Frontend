import type { IconName } from '@/shared/components/Icon';
import { ROUTES } from '@/shared/constants';
import type { AuthUser } from '@/features/auth/types';

// Single source of truth for authenticated navigation.
// Items are strictly permission-gated (§04 RBAC surface control):
// unauthorized nav is completely unrendered.
//
// Role & Capability Design:
// - platform_admin: platform administration only. No personal/org switcher.
// - org_admin: organization governance, cohorts, staff, progress, billing.
// - professor: assigned cohorts, rosters, class progress, curriculum.
// - org_student: personal dashboard, own class, curriculum, achievements.
// - individual_learner: personal dashboard, curriculum, achievements, billing.
//
// `context` is derived from the current URL (see workspaceContext.ts). It
// scopes the menu to the workspace being viewed; it never grants access.

export type NavSection =
  | 'Workspace'
  | 'Overview'
  | 'People'
  | 'Learning'
  | 'Community'
  | 'Platform'
  | 'Organization'
  | 'Teaching'
  | 'Administration';

export interface AppNavItem {
  to: string;
  label: string;
  icon: IconName;
  section: NavSection;
}

function hasAny(permissions: Set<string>, names: string[]): boolean {
  return names.some((name) => permissions.has(name));
}

/**
 * Account settings are not a nav entry for staff: they live behind the gear in the sidebar
 * footer next to the profile, so the sidebar never shows two "Settings" items.
 */
export function buildNavItems(
  user: AuthUser | null,
  context: 'personal' | 'org' | 'class' | 'platform' = 'personal',
): AppNavItem[] {
  if (!user) return [];

  const permissions = new Set(user.permissions ?? []);
  const roles = new Set(user.roles ?? []);
  const items: AppNavItem[] = [];
  const isPlatformAdmin = roles.has('platform_admin') || permissions.has('platform.admin.access');
  const isOrgStudent = roles.has('org_student');
  const add = (item: AppNavItem, when = true) => {
    if (when) items.push(item);
  };

  // ─── Platform administration ──────────────────────────────────────────────
  if (context === 'platform' || isPlatformAdmin) {
    if (!isPlatformAdmin) return [];

    add({ to: ROUTES.ADMIN_DASHBOARD, label: 'Dashboard', icon: 'dashboard', section: 'Overview' });
    add(
      { to: ROUTES.ADMIN_ANALYTICS, label: 'Analytics', icon: 'chart', section: 'Overview' },
      permissions.has('platform.analytics.read'),
    );

    add(
      { to: ROUTES.ADMIN_USERS, label: 'Users', icon: 'users', section: 'People' },
      permissions.has('platform.users.read'),
    );
    add(
      {
        to: ROUTES.ADMIN_ORGANIZATIONS,
        label: 'Organizations',
        icon: 'organization',
        section: 'People',
      },
      permissions.has('platform.organizations.read'),
    );
    add(
      {
        to: ROUTES.ADMIN_ACCESS,
        label: 'Admins & roles',
        icon: 'platform-admins',
        section: 'People',
      },
      permissions.has('platform.admin.invite'),
    );

    add(
      { to: ROUTES.ADMIN_CURRICULUM, label: 'Curriculum', icon: 'curriculum', section: 'Learning' },
      permissions.has('platform.curriculum.manage'),
    );
    add(
      { to: ROUTES.ADMIN_LABS, label: 'Labs', icon: 'lab', section: 'Learning' },
      hasAny(permissions, ['platform.labs.manage', 'platform.labs.admin']),
    );
    add(
      { to: ROUTES.ADMIN_GAMIFICATION, label: 'Gamification', icon: 'award', section: 'Learning' },
      permissions.has('platform.gamification.manage'),
    );

    add(
      {
        to: ROUTES.ADMIN_ANNOUNCEMENTS,
        label: 'Announcements',
        icon: 'megaphone',
        section: 'Community',
      },
      permissions.has('platform.content.moderate'),
    );
    add(
      { to: ROUTES.ADMIN_EVENTS, label: 'Events', icon: 'calendar', section: 'Community' },
      permissions.has('platform.admin.access'),
    );
    add(
      { to: ROUTES.ADMIN_MODERATION, label: 'Moderation', icon: 'flag', section: 'Community' },
      permissions.has('platform.content.moderate'),
    );

    add(
      { to: ROUTES.ADMIN_BILLING, label: 'Billing', icon: 'card', section: 'Platform' },
      permissions.has('platform.billing.manage'),
    );
    add(
      { to: ROUTES.ADMIN_PLANS, label: 'Plans', icon: 'layers', section: 'Platform' },
      permissions.has('platform.billing.manage'),
    );
    add(
      {
        to: ROUTES.ADMIN_EMAIL_TEMPLATES,
        label: 'Email templates',
        icon: 'email',
        section: 'Platform',
      },
      permissions.has('platform.admin.access'),
    );
    add(
      { to: ROUTES.ADMIN_FILES, label: 'Files', icon: 'file', section: 'Platform' },
      permissions.has('platform.admin.access'),
    );
    add(
      { to: ROUTES.ADMIN_AUDIT_LOGS, label: 'Audit logs', icon: 'audit-logs', section: 'Platform' },
      permissions.has('platform.admin.access'),
    );
    add(
      {
        to: ROUTES.ADMIN_SETTINGS,
        label: 'Platform settings',
        icon: 'settings',
        section: 'Platform',
      },
      permissions.has('platform.settings.manage'),
    );
    return items;
  }

  // ─── Organization admin ───────────────────────────────────────────────────
  if (context === 'org' && roles.has('org_admin')) {
    add(
      {
        to: ROUTES.ORG_DASHBOARD,
        label: 'Overview',
        icon: 'organization',
        section: 'Organization',
      },
      hasAny(permissions, ['org:manage', 'org:read']),
    );
    add(
      { to: ROUTES.ORG_CLASSES, label: 'Cohorts', icon: 'classes', section: 'Organization' },
      permissions.has('org:classes:manage'),
    );
    add(
      {
        to: ROUTES.ORG_PROFESSORS,
        label: 'Students & professors',
        icon: 'professors',
        section: 'Organization',
      },
      hasAny(permissions, ['org:professors:invite', 'org:students:invite', 'class:students:read']),
    );
    add(
      {
        to: ROUTES.ORG_STUDENTS_PROGRESS,
        label: 'Student progress',
        icon: 'reports',
        section: 'Organization',
      },
      permissions.has('progress.org.read'),
    );
    add(
      {
        to: ROUTES.LEADERBOARD_COHORT,
        label: 'Leaderboard',
        icon: 'leaderboard',
        section: 'Organization',
      },
      hasAny(permissions, ['gamification:class:read', 'gamification:org:read']),
    );
    add(
      { to: ROUTES.ORG_CURRICULUM, label: 'Curriculum', icon: 'curriculum', section: 'Teaching' },
      hasAny(permissions, ['curriculum.read', 'curriculum:read']),
    );
    add(
      { to: ROUTES.BILLING, label: 'Billing & seats', icon: 'card', section: 'Administration' },
      permissions.has('billing:org:manage'),
    );
    add(
      { to: ROUTES.ORG_MODERATION, label: 'Moderation', icon: 'flag', section: 'Organization' },
      permissions.has('org:manage'),
    );
    add(
      {
        to: ROUTES.ORG_SETTINGS,
        label: 'Organization settings',
        icon: 'settings',
        section: 'Administration',
      },
      permissions.has('org:manage'),
    );
    return items;
  }

  // ─── Professor ────────────────────────────────────────────────────────────
  if (context === 'org' && roles.has('professor')) {
    add({
      to: ROUTES.PROFESSOR_DASHBOARD,
      label: 'Dashboard',
      icon: 'dashboard',
      section: 'Teaching',
    });
    add({ to: ROUTES.ORG_CLASSES, label: 'Cohorts', icon: 'classes', section: 'Teaching' });
    add({ to: ROUTES.ORG_MODERATION, label: 'Moderation', icon: 'flag', section: 'Teaching' });
    add(
      {
        to: ROUTES.LEADERBOARD_COHORT,
        label: 'Leaderboard',
        icon: 'leaderboard',
        section: 'Teaching',
      },
      hasAny(permissions, ['gamification:class:read', 'gamification:org:read']),
    );
    add(
      { to: ROUTES.ORG_CURRICULUM, label: 'Curriculum', icon: 'curriculum', section: 'Teaching' },
      hasAny(permissions, ['curriculum.read', 'curriculum:read']),
    );
    // Shows which organization covers the professor's access (no payments).
    add({ to: ROUTES.BILLING, label: 'Billing', icon: 'card', section: 'Teaching' });
    return items;
  }

  // ─── Student workspace (personal or class context) ────────────────────────
  // Only student-applicable links. No hardcoded Events/Announcements and no
  // staff/personal billing links unless the account actually holds the
  // matching permission.
  if (isOrgStudent || context === 'class') {
    if (permissions.has('dashboard:read')) {
      items.push({
        to: ROUTES.DASHBOARD,
        label: 'Dashboard',
        icon: 'dashboard',
        section: 'Workspace',
      });
    }
    if (permissions.has('enrollment:read')) {
      items.push({
        to: ROUTES.STUDENT_MY_CLASS,
        label: 'My class',
        icon: 'my-class',
        section: 'Workspace',
      });
    }
    if (permissions.has('curriculum:read') || permissions.has('curriculum.read')) {
      items.push({
        to: ROUTES.LEARN,
        label: 'Learn',
        icon: 'curriculum',
        section: 'Workspace',
      });
    }
    if (permissions.has('gamification:profile:read')) {
      items.push({
        to: ROUTES.ACHIEVEMENTS,
        label: 'Achievements',
        icon: 'award',
        section: 'Workspace',
      });
    }
    items.push({
      to: ROUTES.LEADERBOARD,
      label: 'Leaderboard',
      icon: 'leaderboard',
      section: 'Workspace',
    });
    items.push({
      to: ROUTES.SETTINGS,
      label: 'Settings',
      icon: 'settings',
      section: 'Workspace',
    });
    // Org students see which organization provides their access; learners manage their plan.
    items.push({ to: ROUTES.BILLING, label: 'Billing', icon: 'card', section: 'Workspace' });
    return items;
  }

  // ─── Individual learner / staff personal space ────────────────────────────
  // Staff reach this branch only when they are in the personal context.
  if (permissions.has('dashboard:read')) {
    items.push({
      to: ROUTES.DASHBOARD,
      label: 'Dashboard',
      icon: 'dashboard',
      section: 'Workspace',
    });
  }
  if (permissions.has('curriculum:read') || permissions.has('curriculum.read')) {
    items.push({
      to: ROUTES.LEARN,
      label: 'Learn',
      icon: 'curriculum',
      section: 'Workspace',
    });
  }
  if (permissions.has('gamification:profile:read')) {
    items.push({
      to: ROUTES.ACHIEVEMENTS,
      label: 'Achievements',
      icon: 'award',
      section: 'Workspace',
    });
  }
  items.push({
    to: ROUTES.LEADERBOARD,
    label: 'Leaderboard',
    icon: 'leaderboard',
    section: 'Workspace',
  });
  items.push({
    to: ROUTES.SETTINGS,
    label: 'Settings',
    icon: 'settings',
    section: 'Workspace',
  });
  if (permissions.has('billing:subscription:read')) {
    items.push({
      to: ROUTES.BILLING,
      label: 'Billing',
      icon: 'card',
      section: 'Workspace',
    });
  }

  return items;
}
