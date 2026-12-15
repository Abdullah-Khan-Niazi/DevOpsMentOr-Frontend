import {
  DataTable,
  EmptyState,
  Icon,
  IconButton,
  MiddleEllipsis,
  type DataTableColumn,
  type IconName,
} from '@/shared/components';
import type { InvitationDto } from '../types';
import { OrgTableSkeleton } from './OrgTableSkeleton';
import { formatDate } from '@/shared/utils';

interface InvitationStatusTableProps {
  invitations: InvitationDto[];
  isLoading: boolean;
  resendingId?: number | null;
  canResend: boolean;
  onResend: (invitation: InvitationDto) => void;
  /** Withdraws a pending invitation; the action is hidden when omitted. */
  onRevoke?: (invitation: InvitationDto) => void;
  revokingId?: number | null;
  /** A new page is loading: rows dim in place. */
  busy?: boolean;
}

const STATUS_LABEL: Record<InvitationDto['status'], string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  declined: 'Revoked',
  expired: 'Expired',
};

const STATUS_META: Record<InvitationDto['status'], { icon: IconName; tone: string }> = {
  pending: { icon: 'clock', tone: 'text-warning' },
  accepted: { icon: 'check-circle', tone: 'text-success' },
  declined: { icon: 'block', tone: 'text-error' },
  expired: { icon: 'hourglass', tone: 'text-muted' },
};

/** F3 contract §10: invitation status grid with column sorting and per-row resend action. */
export function InvitationStatusTable({
  invitations,
  isLoading,
  resendingId = null,
  canResend = false,
  onResend,
  onRevoke,
  revokingId = null,
  busy = false,
}: InvitationStatusTableProps) {
  if (isLoading) {
    return <OrgTableSkeleton label="Loading invitations" columns={canResend ? 5 : 4} />;
  }

  if (invitations.length === 0) {
    return <EmptyState icon="email" title="No invitations for this cohort yet" />;
  }

  const columns: DataTableColumn<InvitationDto>[] = [
    {
      id: 'inviteeEmail',
      header: 'Invitee email',
      truncate: true,
      className: 'font-mono text-xs font-semibold text-card-foreground',
      sortValue: (i) => i.inviteeEmail.toLowerCase(),
      render: (i) => (
        <>
          <MiddleEllipsis text={i.inviteeEmail} />
          {/* The date columns drop out below md; their values stack under the email instead. */}
          <div className="tnum mt-1 font-normal text-muted md:hidden">
            Sent {formatDate(i.createdAt)} · Expires {formatDate(i.expiresAt)}
          </div>
        </>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      nowrap: true,
      sortValue: (i) => i.status,
      render: (i) => (
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium ${STATUS_META[i.status].tone}`}
        >
          <Icon name={STATUS_META[i.status].icon} size={16} />
          {STATUS_LABEL[i.status]}
        </span>
      ),
    },
    {
      id: 'createdAt',
      header: 'Sent on',
      hideBelow: 'md',
      nowrap: true,
      muted: true,
      className: 'tnum font-mono text-xs',
      sortValue: (i) => new Date(i.createdAt).getTime(),
      render: (i) => (
        <>
          {formatDate(i.createdAt)}
          {/* Expires has its own column from lg up; between md and lg it stacks here. */}
          <div className="tnum mt-1 lg:hidden">Expires {formatDate(i.expiresAt)}</div>
        </>
      ),
    },
    {
      id: 'expiresAt',
      header: 'Expires on',
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      className: 'tnum font-mono text-xs',
      sortValue: (i) => new Date(i.expiresAt).getTime(),
      render: (i) => formatDate(i.expiresAt),
    },
  ];
  if (canResend) {
    columns.push({
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (i) =>
        // Nothing left to do for an invitation that was accepted or revoked.
        i.status === 'accepted' || i.status === 'declined' ? null : (
          <span className="inline-flex items-center gap-1">
            <IconButton
              icon="send"
              label={
                i.status === 'expired'
                  ? `Send a fresh invitation to ${i.inviteeEmail}`
                  : `Resend invitation to ${i.inviteeEmail}`
              }
              isLoading={resendingId === i.invitationId}
              onClick={() => onResend(i)}
            />
            {onRevoke ? (
              <IconButton
                icon="block"
                label={`Revoke invitation to ${i.inviteeEmail}`}
                isLoading={revokingId === i.invitationId}
                onClick={() => onRevoke(i)}
              />
            ) : null}
          </span>
        ),
    });
  }

  return (
    <DataTable
      label="Cohort invitations"
      rows={invitations}
      rowKey={(i) => i.invitationId}
      columns={columns}
      busy={busy}
    />
  );
}

export default InvitationStatusTable;
