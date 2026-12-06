import { useLocation } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/stores/authStore';
import {
  activeRoleHome,
  resolveActiveRole,
  resolveWorkspaceKind,
  type ActiveRole,
  type WorkspaceKind,
} from '@/shared/components/Layout/workspaceContext';

export interface ActiveRoleState {
  role: ActiveRole;
  workspace: WorkspaceKind;
  /** Landing page of the active role. */
  home: string;
  isStaff: boolean;
  isLearner: boolean;
}

/**
 * Single source for "which role is the user acting as": shared pages (settings, billing,
 * leaderboard, notifications, profile) branch on this instead of checking roles themselves.
 */
export function useActiveRole(): ActiveRoleState {
  const { pathname } = useLocation();
  const user = useAuthStore((state) => state.user);
  const workspace = resolveWorkspaceKind(pathname, user);
  const role = resolveActiveRole(workspace, user);
  return {
    role,
    workspace,
    home: activeRoleHome(role),
    isStaff: role === 'org_admin' || role === 'professor' || role === 'platform_admin',
    isLearner: role === 'org_student' || role === 'individual_learner',
  };
}
