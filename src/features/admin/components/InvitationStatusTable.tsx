import {
  DataTable,
  EmptyState,
  IconButton,
  Pagination,
  Skeleton,
  type DataTableColumn,
} from '@/shared/components';
import { useClientTable } from '@/shared/hooks';
import type { PendingAdminInvite } from '@/features/auth/types';

// InvitationStatusTable - pending platform-admin invitations with revoke
// (plain-text status, no pills/badges §2.2; confirm dialog before revoke).

interface InvitationStatusTableProps {
  invites: PendingAdminInvite[] | undefined;
  isLoading: boolean;
  revokingId: string | null;
  onRevoke: (invite: PendingAdminInvite) => void;
}

function formatExpiry(iso: string): string {
  const expiresAt = new Date(iso);
  if (Number.isNaN(expiresAt.getTime())) return iso;
  return expiresAt.toLocaleString();
}

export function InvitationStatusTableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="w-full" role="status" aria-label="Loading invitations">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-4 px-3 py-3">
          <div className="w-1/3 space-y-1.5">
            <Skeleton className="h-4 w-32 rounded-xs" />
            <Skeleton className="h-3 w-44 rounded-xs" />
          </div>
          <Skeleton className="hidden h-4 w-36 rounded-xs sm:block" />
          <Skeleton className="h-7 w-7 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function InvitationStatusTable({
  invites,
  isLoading,
  revokingId,
  onRevoke,
}: InvitationStatusTableProps) {
  const columns: DataTableColumn<PendingAdminInvite>[] = [
    {
      id: 'name',
      header: 'Invitee',
      sortValue: (invite) => invite.fullName.toLowerCase(),
      render: (invite) => (
        <>
          <div className="font-medium text-card-foreground">{invite.fullName}</div>
          <div className="font-mono text-xs text-muted">{invite.email}</div>
        </>
      ),
    },
    {
      id: 'expires',
      header: 'Expires',
      hideBelow: 'sm',
      nowrap: true,
      muted: true,
      sortValue: (invite) => new Date(invite.expiresAt).getTime() || 0,
      render: (invite) => formatExpiry(invite.expiresAt),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (invite) => (
        <IconButton
          icon="block"
          tone="danger"
          label={`Revoke invitation for ${invite.fullName}`}
          disabled={revokingId === invite.id}
          isLoading={revokingId === invite.id}
          onClick={() => onRevoke(invite)}
        />
      ),
    },
  ];
  const table = useClientTable(invites ?? [], columns);

  if (isLoading) return <InvitationStatusTableSkeleton />;

  if (!invites || invites.length === 0) {
    return <EmptyState icon="email" title="No pending invitations" />;
  }

  return (
    <>
      <DataTable
        label="Pending invitations"
        rows={table.rows}
        rowKey={(invite) => invite.id}
        columns={table.columns}
        sort={table.sort}
      />
      <Pagination {...table.pagination} />
    </>
  );
}
