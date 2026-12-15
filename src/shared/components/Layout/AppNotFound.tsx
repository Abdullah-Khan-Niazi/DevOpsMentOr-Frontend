import { useLocation } from 'react-router-dom';
import { Button } from '@/shared/components/Button';
import { EmptyState } from '@/shared/components/EmptyState';
import type { IconName } from '@/shared/components/Icon';
import { NotionPage, NotionTitle } from '@/shared/components/Notion';
import { ROUTES } from '@/shared/constants';
import { getDefaultRouteForUser } from '@/features/auth/utils/rbac';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { AppChrome } from './AppChrome';
import { useInsideChrome } from './chromeContext';
import {
  activeRoleHome,
  resolveActiveRole,
  resolveWorkspaceKind,
  workspaceForUser,
} from './workspaceContext';

function NotFoundContent({ home }: { home: string }) {
  return (
    <NotionPage>
      <NotionTitle
        icon="search"
        title="Page not found"
        description="This page does not exist, or it is not part of your account."
        actions={
          <Button href={home} variant="primary">
            Back to dashboard
          </Button>
        }
      />
    </NotionPage>
  );
}

/**
 * 404 for signed-in users. Always renders inside the role's app shell (header and navigation
 * unchanged) with plain copy and a button to the role's home. When it is shown from a guard that
 * sits outside a shell it wraps itself in one, pinned to the user's own workspace.
 */
export function AppNotFound() {
  const user = useAuthStore((state) => state.user);
  const inside = useInsideChrome();
  const location = useLocation();

  if (inside) {
    const role = resolveActiveRole(resolveWorkspaceKind(location.pathname, user), user);
    return <NotFoundContent home={activeRoleHome(role)} />;
  }

  const workspace = workspaceForUser(user);
  return (
    <AppChrome workspace={workspace}>
      <NotFoundContent home={getDefaultRouteForUser(user)} />
    </AppChrome>
  );
}

export interface GuestPreviewProps {
  icon: IconName;
  title: string;
  description: string;
}

/** Locked preview shown to guest accounts on learner-only pages: explains and offers Upgrade. */
export function GuestPreview({ icon, title, description }: GuestPreviewProps) {
  return (
    <NotionPage>
      <NotionTitle icon={icon} title={title} description={description} />
      <EmptyState
        icon="lock"
        title="Available with a learner account"
        message="Guest accounts can look around, but courses, progress and achievements need a full learner account."
        action={
          <Button href={ROUTES.BILLING} variant="primary">
            Upgrade
          </Button>
        }
      />
    </NotionPage>
  );
}

export default AppNotFound;
