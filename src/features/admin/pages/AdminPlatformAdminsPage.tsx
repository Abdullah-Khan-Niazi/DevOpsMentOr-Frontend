import { useState } from 'react';
import {
  Card,
  ConfirmDialog,
  DataTable,
  ErrorState,
  IconButton,
  PageHeader,
  toast,
  type DataTableColumn,
} from '@/shared/components';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { getErrorMessage } from '@/shared/services/apiError';
import { formatDate } from '@/shared/utils';
import { usePlatformAdmins, useRevokePlatformAdmin } from '../hooks/useAdminConsole';
import type { PlatformAdminItem } from '../types';
import { useAdminInvites } from '@/features/auth/hooks';
import type { AdminInvitePayload, PendingAdminInvite } from '@/features/auth/types';
import { AdminInviteForm } from '../components/AdminInviteForm';
import { InvitationStatusTable } from '../components/InvitationStatusTable';
import { AdminPlatformAdminsSkeleton } from './AdminPlatformAdminsSkeleton';
import '@/shared/styles/app.css';
import './AdminPlatformAdminsPage.css';

export default function AdminPlatformAdminsPage() {
  const { list, send, revoke, refetch } = useAdminInvites();
  const [revokeTarget, setRevokeTarget] = useState<PendingAdminInvite | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const admins = usePlatformAdmins();
  const revokeAdmin = useRevokePlatformAdmin();
  const me = useAuthStore((state) => state.user?.userId);
  const [adminTarget, setAdminTarget] = useState<PlatformAdminItem | null>(null);

  const adminColumns: DataTableColumn<PlatformAdminItem>[] = [
    {
      id: 'name',
      header: 'Administrator',
      sortValue: (a) => (a.fullName ?? a.username).toLowerCase(),
      render: (a) => (
        <>
          <div className="font-medium text-card-foreground">
            {a.fullName ?? a.username}
            {a.userId === me ? ' (you)' : ''}
          </div>
          <div className="font-mono text-xs text-muted">{a.email}</div>
        </>
      ),
    },
    {
      id: 'since',
      header: 'Admin since',
      hideBelow: 'md',
      nowrap: true,
      muted: true,
      sortValue: (a) => new Date(a.createdAt).getTime(),
      render: (a) => formatDate(a.createdAt),
    },
    {
      id: 'status',
      header: 'Status',
      nowrap: true,
      muted: true,
      render: (a) => (a.isBanned ? 'Banned' : a.isActive ? 'Active' : 'Inactive'),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      nowrap: true,
      render: (a) =>
        a.userId === me || (admins.data?.length ?? 0) <= 1 ? null : (
          <IconButton
            icon="x-circle"
            label={`Revoke admin access for ${a.fullName ?? a.username}`}
            onClick={() => setAdminTarget(a)}
          />
        ),
    },
  ];

  const handleSend = (values: AdminInvitePayload) => {
    send.mutate(values, {
      onSuccess: () => {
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
        setRevokeTarget(null);
        setRevokingId(null);
        void refetch();
      },
      onError: (error) => {
        toast.error(error.message);
        setRevokeTarget(null);
        setRevokingId(null);
      },
    });
  };

  if (list.isLoading) return <AdminPlatformAdminsSkeleton />;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <PageHeader title="Platform administrators" />

      <div className="admin-stack">
        <Card className="admin-card">
          <h2 className="admin-card__title">Invite an administrator</h2>
          <AdminInviteForm
            status={
              send.isPending
                ? 'loading'
                : send.isSuccess
                  ? 'success'
                  : send.isError
                    ? 'error'
                    : 'idle'
            }
            onStatusSettled={send.reset}
            onSubmit={handleSend}
          />
        </Card>

        <section className="flex flex-col gap-2" aria-labelledby="current-admins-heading">
          <h2 id="current-admins-heading" className="text-base font-semibold text-card-foreground">
            Current administrators
          </h2>
          {admins.isError ? (
            <ErrorState
              error={admins.error}
              onRetry={() => void admins.refetch()}
              retrying={admins.isRefetching}
              compact
            />
          ) : (
            <DataTable
              label="Platform administrators"
              rows={admins.data ?? []}
              rowKey={(a) => a.userId}
              columns={adminColumns}
              busy={admins.isLoading}
            />
          )}
        </section>

        <section className="flex flex-col gap-2" aria-labelledby="pending-invites-heading">
          <h2 id="pending-invites-heading" className="text-base font-semibold text-card-foreground">
            Pending invitations
          </h2>
          {list.isError ? (
            <ErrorState
              error={list.error}
              onRetry={() => void refetch()}
              retrying={list.isRefetching}
              compact
            />
          ) : (
            <InvitationStatusTable
              invites={list.data}
              isLoading={list.isLoading}
              revokingId={revokingId}
              onRevoke={setRevokeTarget}
            />
          )}
        </section>
      </div>

      <ConfirmDialog
        open={adminTarget !== null}
        tone="danger"
        title="Revoke admin access?"
        message={`${adminTarget?.fullName ?? adminTarget?.username ?? ''} (${adminTarget?.email ?? ''}) will lose platform admin access.`}
        consequence="The account stays and becomes a regular learner. Every session is signed out now. You can invite them again later."
        confirmLabel="Revoke access"
        statusLabels={{ loading: 'Revoking…', success: 'Revoked', error: "Couldn't revoke" }}
        onCancel={() => setAdminTarget(null)}
        onConfirm={() =>
          revokeAdmin.mutateAsync(adminTarget?.userId ?? 0).then(() => {
            setAdminTarget(null);
            toast.success('Admin access revoked.');
          })
        }
        onError={(error) =>
          toast.error(getErrorMessage(error, 'Access was not revoked. Try again.'))
        }
      />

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
    </div>
  );
}
