import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { getDefaultRouteForUser } from '@/features/auth/utils/rbac';
import { ROUTES } from '@/shared/constants';

/**
 * The learner dashboard (`/dashboard`) is shared by individual learners and org students only.
 * Accounts that hold no learner role (platform admins, org admins, professors) are sent to their
 * own landing page (or `to`, e.g. the cohort leaderboard) instead of an empty learner view.
 */
export function StaffHomeRedirect({ children, to }: { children: ReactNode; to?: string }) {
  const user = useAuthStore((state) => state.user);
  const roles = user?.roles ?? [];
  const isLearner = roles.includes('individual_learner') || roles.includes('org_student');
  // Guests hold no staff role and no learner role: they keep the shared pages (dashboard preview,
  // global leaderboard) instead of being sent to a staff-only destination they cannot open.
  const isGuest = roles.includes('guest');
  if (user && !isLearner && !isGuest) {
    const target = to ?? getDefaultRouteForUser(user);
    if (target !== ROUTES.DASHBOARD) return <Navigate to={target} replace />;
  }
  return <>{children}</>;
}
