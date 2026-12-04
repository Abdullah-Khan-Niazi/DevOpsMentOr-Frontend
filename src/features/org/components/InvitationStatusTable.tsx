import { useState, useMemo } from 'react';
import { Button, EmptyState, Icon, SortableHeader, type IconName } from '@/shared/components';
import type { InvitationDto } from '../types';
import { OrgTableSkeleton } from './OrgTableSkeleton';

type SortColumn = 'inviteeEmail' | 'status' | 'createdAt' | 'expiresAt';
type SortDirection = 'asc' | 'desc';

interface InvitationStatusTableProps {
  invitations: InvitationDto[];
  isLoading: boolean;
  resendingId?: number | null;
  canResend: boolean;
  onResend: (invitation: InvitationDto) => void;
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

/** F3 contract §10: invitation status table with column sorting and per-row resend action. */
export function InvitationStatusTable({
  invitations,
  isLoading,
  resendingId = null,
  canResend = false,
  onResend,
}: InvitationStatusTableProps) {
  const [sortCol, setSortCol] = useState<SortColumn>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const handleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
  };

  const sortedInvitations = useMemo(() => {
    const list = [...invitations];
    list.sort((a, b) => {
      let valA: string | number = '';
      let valB: string | number = '';

      switch (sortCol) {
        case 'inviteeEmail':
          valA = a.inviteeEmail.toLowerCase();
          valB = b.inviteeEmail.toLowerCase();
          break;
        case 'status':
          valA = a.status;
          valB = b.status;
          break;
        case 'createdAt':
          valA = new Date(a.createdAt).getTime();
          valB = new Date(b.createdAt).getTime();
          break;
        case 'expiresAt':
          valA = new Date(a.expiresAt).getTime();
          valB = new Date(b.expiresAt).getTime();
          break;
      }

      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [invitations, sortCol, sortDir]);

  if (isLoading) {
    return <OrgTableSkeleton label="Loading invitations" columns={canResend ? 5 : 4} />;
  }

  if (invitations.length === 0) {
    return <EmptyState icon="email" title="No invitations for this cohort yet" />;
  }

  return (
    <div className="w-full max-w-full overflow-x-auto">
      <table className="w-full text-left text-sm border-collapse">
        <thead>
          <tr className="text-xs text-muted">
            <SortableHeader
              column="inviteeEmail"
              activeColumn={sortCol}
              direction={sortDir}
              onSort={handleSort}
              className="px-4 py-3 font-medium"
            >
              Invitee email
            </SortableHeader>
            <SortableHeader
              column="status"
              activeColumn={sortCol}
              direction={sortDir}
              onSort={handleSort}
              className="px-4 py-3 font-medium"
            >
              Status
            </SortableHeader>
            <SortableHeader
              column="createdAt"
              activeColumn={sortCol}
              direction={sortDir}
              onSort={handleSort}
              className="px-4 py-3 font-medium"
            >
              Sent on
            </SortableHeader>
            <SortableHeader
              column="expiresAt"
              activeColumn={sortCol}
              direction={sortDir}
              onSort={handleSort}
              className="px-4 py-3 font-medium"
            >
              Expires on
            </SortableHeader>
            {canResend ? <th className="px-4 py-3 text-right font-medium">Actions</th> : null}
          </tr>
        </thead>
        <tbody className="enter-stagger">
          {sortedInvitations.map((invite) => (
            <tr key={invite.invitationId} className="hover:bg-(--surface-hover)">
              <td className="px-4 py-3.5 font-mono text-xs font-semibold text-card-foreground">
                {invite.inviteeEmail}
              </td>
              <td className="px-4 py-3.5">
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-medium ${STATUS_META[invite.status].tone}`}
                >
                  <Icon name={STATUS_META[invite.status].icon} size={16} />
                  {STATUS_LABEL[invite.status]}
                </span>
              </td>
              <td className="px-4 py-3.5 text-xs text-muted font-mono">
                {new Date(invite.createdAt).toLocaleDateString()}
              </td>
              <td className="px-4 py-3.5 text-xs text-muted font-mono">
                {new Date(invite.expiresAt).toLocaleDateString()}
              </td>
              {canResend ? (
                <td className="px-4 py-3.5 text-right">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={invite.status === 'accepted'}
                    isLoading={resendingId === invite.invitationId}
                    onClick={() => onResend(invite)}
                  >
                    Resend
                  </Button>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default InvitationStatusTable;
