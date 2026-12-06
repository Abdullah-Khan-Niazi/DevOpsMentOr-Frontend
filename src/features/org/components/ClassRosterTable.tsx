import { DataTable, EmptyState, Icon, IconButton, type DataTableColumn } from '@/shared/components';
import type { RosterStudentDto } from '../types';
import { OrgTableSkeleton } from './OrgTableSkeleton';

interface ClassRosterTableProps {
  students: RosterStudentDto[];
  isLoading: boolean;
  canManage: boolean;
  onWithdraw: (userId: number) => void;
  /** A new page is loading: rows dim in place. */
  busy?: boolean;
  /** A search is applied (changes the empty-state copy). */
  filtered?: boolean;
}

/** F3 contract §09 SCR-F3-07: roster grid with column sorting and withdraw action. */
export function ClassRosterTable({
  students,
  isLoading,
  canManage,
  onWithdraw,
  busy = false,
  filtered = false,
}: ClassRosterTableProps) {
  if (isLoading) {
    return <OrgTableSkeleton label="Loading roster" columns={canManage ? 4 : 3} />;
  }

  if (students.length === 0) {
    return (
      <EmptyState
        icon={filtered ? 'search' : 'users'}
        title={filtered ? 'No students match this search' : 'No students enrolled yet'}
      />
    );
  }

  const columns: DataTableColumn<RosterStudentDto>[] = [
    {
      id: 'fullName',
      header: 'Student',
      sortValue: (s) => (s.fullName ?? s.email).toLowerCase(),
      render: (s) => (
        <>
          <div className="font-medium text-card-foreground">{s.fullName ?? '-'}</div>
          <div className="font-mono text-xs text-muted">{s.email}</div>
        </>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      hideBelow: 'sm',
      nowrap: true,
      sortValue: (s) => (s.isActive ? 1 : 0),
      render: (s) => (
        <span
          className={`inline-flex items-center gap-1.5 font-mono text-xs font-medium ${
            s.isActive ? 'text-success' : 'text-muted'
          }`}
        >
          <Icon name={s.isActive ? 'check-circle' : 'block'} size={16} />
          {s.isActive ? 'Active' : 'Withdrawn'}
        </span>
      ),
    },
    {
      id: 'enrolledAt',
      header: 'Enrolled',
      hideBelow: 'md',
      nowrap: true,
      muted: true,
      className: 'font-mono text-xs',
      sortValue: (s) => new Date(s.enrolledAt).getTime(),
      render: (s) => new Date(s.enrolledAt).toLocaleDateString(),
    },
  ];
  if (canManage) {
    columns.push({
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (s) =>
        s.isActive ? (
          <IconButton
            icon="logout"
            tone="danger"
            label={`Withdraw ${s.fullName ?? s.email}`}
            onClick={() => onWithdraw(s.userId)}
          />
        ) : null,
    });
  }

  return (
    <DataTable
      label="Class roster"
      rows={students}
      rowKey={(s) => s.userId}
      columns={columns}
      busy={busy}
    />
  );
}

export default ClassRosterTable;
