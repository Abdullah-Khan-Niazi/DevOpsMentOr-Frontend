import { formatDate } from '@/shared/utils';
import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  DatabaseView,
  Drawer,
  EmptyState,
  ErrorState,
  NotionPage,
  NotionPageSkeleton,
  NotionTitle,
  PropertyList,
  TabSwitcher,
  ToggleBlock,
  toast,
  type DatabaseColumn,
} from '@/shared/components';
import { useUrlState } from '@/shared/hooks';
import { useAdminInvites } from '@/features/auth/hooks';
import type { AdminInvitePayload, PendingAdminInvite } from '@/features/auth/types';
import { useRoles, type Role } from '@/features/roles';
import { AdminInviteForm } from '../components/AdminInviteForm';
import { InvitationStatusTable } from '../components/InvitationStatusTable';
import { usePlatformAdmins } from '../hooks';
import type { PlatformAdminItem } from '../types';

const TAB_IDS = ['admins', 'roles'] as const;
type AccessTab = (typeof TAB_IDS)[number];

const ROLE_LABELS: Record<string, string> = {
  platform_admin: 'Platform admin',
  org_admin: 'Organization admin',
  professor: 'Professor',
  org_student: 'Organization student',
  individual_learner: 'Individual learner',
  guest: 'Guest',
};

const adminColumns: DatabaseColumn<PlatformAdminItem>[] = [
  {
    id: 'name',
    header: 'Administrator',
    sortValue: (a) => (a.fullName ?? a.username).toLowerCase(),
    render: (a) => (
      <>
        <span className="font-medium">{a.fullName ?? a.username}</span>
        <div className="font-mono text-xs text-muted">{a.email}</div>
      </>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    render: (a) =>
      a.isBanned ? (
        <span className="text-error">Banned</span>
      ) : a.isActive ? (
        <span className="text-success">Active</span>
      ) : (
        <span className="text-muted">Inactive</span>
      ),
  },
  {
    id: 'since',
    header: 'Admin since',
    alignEnd: true,
    hideBelow: 'md',
    sortValue: (a) => new Date(a.createdAt).getTime(),
    render: (a) => formatDate(a.createdAt),
  },
];

/** Permissions grouped by their area (the part before the first `.` or `:`). */
function groupPermissions(permissions: string[]): Array<{ area: string; names: string[] }> {
  const groups = new Map<string, string[]>();
  for (const permission of permissions) {
    const [area] = permission.split(/[.:]/);
    const names = groups.get(area) ?? [];
    names.push(permission);
    groups.set(area, names);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([area, names]) => ({ area, names: names.sort() }));
}

function RoleBlock({ role }: { role: Role }) {
  const groups = groupPermissions(role.permissions);
  return (
    <ToggleBlock
      title={ROLE_LABELS[role.name] ?? role.name}
      icon="shield"
      count={role.permissions.length}
      defaultOpen={false}
    >
      <div className="grid gap-3">
        {role.description ? <p className="m-0 text-sm text-muted">{role.description}</p> : null}
        {groups.length === 0 ? (
          <p className="m-0 text-sm text-muted">This role holds no permissions.</p>
        ) : (
          <PropertyList
            items={groups.map((group) => ({
              label: group.area,
              value: (
                <span className="font-mono text-xs leading-relaxed text-muted">
                  {group.names.join(', ')}
                </span>
              ),
            }))}
          />
        )}
      </div>
    </ToggleBlock>
  );
}

/**
 * Platform access in one place: who administers the platform, pending admin invitations, and
 * what every role is allowed to do. Replaces the separate Platform admins and legacy Roles pages.
 */
export default function AdminAccessPage() {
  const [tab, setTab] = useUrlState<AccessTab>('tab', TAB_IDS, 'admins');
  const admins = usePlatformAdmins();
  const roles = useRoles();
  const { list: invites, send, revoke, refetch } = useAdminInvites();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<PendingAdminInvite | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  const handleSend = (values: AdminInvitePayload) => {
    send.mutate(values, {
      onSuccess: () => {
        toast.success(`Invitation sent to ${values.email}`);
        setInviteOpen(false);
        void refetch();
      },
      onError: (error) => toast.error(error.message),
    });
  };

  const handleRevoke = () => {
    if (!revokeTarget) return;
    setRevokingId(revokeTarget.id);
    revoke.mutate(revokeTarget.id, {
      onSuccess: () => {
        toast.success('Invitation revoked');
        void refetch();
      },
      onError: (error) => toast.error(error.message),
      onSettled: () => {
        setRevokeTarget(null);
        setRevokingId(null);
      },
    });
  };

  if (admins.isLoading && invites.isLoading) {
    return <NotionPageSkeleton label="Loading admins and roles" stats={0} sections={2} />;
  }

  const pendingCount = (invites.data ?? []).length;

  return (
    <NotionPage>
      <NotionTitle
        icon="platform-admins"
        title="Admins & roles"
        actions={
          tab === 'admins' ? (
            <Button
              variant="primary"
              size="sm"
              iconName="person-add"
              onClick={() => setInviteOpen(true)}
            >
              Invite administrator
            </Button>
          ) : null
        }
      />

      <TabSwitcher<AccessTab>
        ariaLabel="Access sections"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'admins', label: 'Administrators', icon: 'platform-admins' },
          { id: 'roles', label: 'Roles & permissions', icon: 'shield' },
        ]}
      />

      {tab === 'admins' ? (
        <>
          <ToggleBlock title="Administrators" icon="platform-admins" count={admins.data?.length}>
            <DatabaseView
              rows={admins.data ?? []}
              rowKey={(a) => a.userId}
              columns={adminColumns}
              loading={admins.isLoading}
              error={admins.isError ? 'Could not load administrators.' : null}
              onRetry={() => void admins.refetch()}
              emptyTitle="No platform administrators"
            />
          </ToggleBlock>

          <ToggleBlock title="Pending invitations" icon="email" count={pendingCount}>
            {invites.isError ? (
              <ErrorState
                error={invites.error}
                onRetry={() => void refetch()}
                retrying={invites.isRefetching}
                compact
              />
            ) : (
              <InvitationStatusTable
                invites={invites.data}
                isLoading={invites.isLoading}
                revokingId={revokingId}
                onRevoke={setRevokeTarget}
              />
            )}
          </ToggleBlock>
        </>
      ) : roles.isError ? (
        <ErrorState
          error={roles.error}
          onRetry={() => void roles.refetch()}
          retrying={roles.isRefetching}
        />
      ) : !roles.isLoading && (roles.data ?? []).length === 0 ? (
        <EmptyState
          icon="shield"
          title="No roles to show"
          message="The server returned no roles."
        />
      ) : (
        <div className="grid gap-2">
          {[...(roles.data ?? [])]
            .sort((a, b) => b.priority - a.priority)
            .map((role) => (
              <RoleBlock key={role.id} role={role} />
            ))}
        </div>
      )}

      <Drawer
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite an administrator"
        size="md"
        busy={send.isPending}
      >
        <AdminInviteForm
          status={send.isPending ? 'loading' : send.isError ? 'error' : 'idle'}
          onStatusSettled={send.reset}
          onSubmit={handleSend}
        />
      </Drawer>

      <ConfirmDialog
        open={revokeTarget !== null}
        title="Revoke invitation?"
        message={`Revoke this invitation? ${revokeTarget?.fullName ?? ''} (${revokeTarget?.email ?? ''}) will no longer be able to activate the account.`}
        consequence="The invitation link stops working immediately. Send a new invitation to let this person activate the account."
        confirmLabel="Revoke"
        isLoading={revokingId !== null}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={handleRevoke}
      />
    </NotionPage>
  );
}
