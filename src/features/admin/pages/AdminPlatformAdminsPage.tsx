import { useState } from 'react';
import { Card, ConfirmDialog, ErrorState, PageHeader, toast } from '@/shared/components';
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
