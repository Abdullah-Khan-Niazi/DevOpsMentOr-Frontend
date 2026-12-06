import type { User } from '../types';
import { DataTable, Icon, type DataTableColumn } from '@/shared/components';

interface UsersTableProps {
  users: User[];
  busy?: boolean;
}

const STATUS_LABEL: Record<User['status'], string> = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  SUSPENDED: 'Suspended',
};

const columns: DataTableColumn<User>[] = [
  {
    id: 'name',
    header: 'User',
    sortValue: (u) => (u.fullName ?? u.username).toLowerCase(),
    render: (u) => (
      <>
        <div className="font-medium text-card-foreground">{u.fullName ?? u.username}</div>
        <div className="font-mono text-xs text-muted">
          @{u.username} {u.email}
        </div>
      </>
    ),
  },
  {
    id: 'roles',
    header: 'Roles',
    hideBelow: 'md',
    muted: true,
    sortValue: (u) => u.roles.join(', '),
    render: (u) => (u.roles.length > 0 ? u.roles.map((r) => r.replace('_', ' ')).join(', ') : '-'),
  },
  {
    id: 'status',
    header: 'Status',
    nowrap: true,
    sortValue: (u) => u.status,
    render: (u) => (
      <span
        className={`inline-flex items-center gap-1 text-sm font-medium ${
          u.status === 'ACTIVE' ? 'text-success' : 'text-muted-foreground'
        }`}
      >
        <Icon name={u.status === 'ACTIVE' ? 'check-circle' : 'block'} size={16} />
        {STATUS_LABEL[u.status]}
      </span>
    ),
  },
  {
    id: 'createdAt',
    header: 'Joined',
    hideBelow: 'lg',
    align: 'end',
    nowrap: true,
    muted: true,
    sortValue: (u) => new Date(u.createdAt).getTime(),
    render: (u) => new Date(u.createdAt).toLocaleDateString(),
  },
];

export function UsersTable({ users, busy = false }: UsersTableProps) {
  return (
    <DataTable label="Users" rows={users} rowKey={(u) => u.userId} columns={columns} busy={busy} />
  );
}
