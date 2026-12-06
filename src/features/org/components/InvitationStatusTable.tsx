import {
  DataTable,
  EmptyState,
  Icon,
  IconButton,
  type DataTableColumn,
  type IconName,
} from '@/shared/components';
import type { InvitationDto } from '../types';
import { OrgTableSkeleton } from './OrgTableSkeleton';

interface InvitationStatusTableProps {
  invitations: InvitationDto[];
  isLoading: boolean;
  resendingId?: number | null;
  canResend: boolean;
  onResend: (invitation: InvitationDto) => void;
  /** A new page is loading: rows dim in place. */
  busy?: boolean;
}

const STATUS_LABEL: Record<InvitationDto['status'], string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  declined: 'Declined',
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
      className: 'font-mono text-xs font-semibold text-card-foreground',
      sortValue: (i) => i.inviteeEmail.toLowerCase(),
      render: (i) => i.inviteeEmail,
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
      className: 'font-mono text-xs',
      sortValue: (i) => new Date(i.createdAt).getTime(),
      render: (i) => new Date(i.createdAt).toLocaleDateString(),
    },
    {
      id: 'expiresAt',
      header: 'Expires on',
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      className: 'font-mono text-xs',
      sortValue: (i) => new Date(i.expiresAt).getTime(),
      render: (i) => new Date(i.expiresAt).toLocaleDateString(),
    },
  ];
  if (canResend) {
    columns.push({
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (i) => (
        <IconButton
          icon="send"
          label={`Resend invitation to ${i.inviteeEmail}`}
          disabled={i.status === 'accepted'}
          isLoading={resendingId === i.invitationId}
          onClick={() => onResend(i)}
        />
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
