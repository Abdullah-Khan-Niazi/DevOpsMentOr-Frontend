import { Link } from 'react-router-dom';
import { DataTable, EmptyState, type DataTableColumn } from '@/shared/components';
import { AdminUserTableSkeleton } from '../pages/AdminUsersSkeleton';
import { ROUTES } from '@/shared/constants';
import type { AdminUserListItem } from '../types';

function formatDate(value: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatRolesText(roles: string[]): string {
  if (!roles || roles.length === 0) return '-';
  return roles.map((r) => r.replace('_', ' ')).join(', ');
}

interface AdminUserTableProps {
  users: AdminUserListItem[];
  isLoading: boolean;
}

const columns: DataTableColumn<AdminUserListItem>[] = [
  {
    id: 'user',
    header: 'User',
    sortValue: (u) => (u.fullName ?? u.username).toLowerCase(),
    render: (user) => (
      <>
        <Link
          to={ROUTES.ADMIN_USER_DETAIL.replace(':userId', String(user.userId))}
          className="rounded-sm font-medium text-card-foreground outline-none [transition:color_var(--motion-color)] hover:text-brand-600 focus-visible:[box-shadow:var(--focus-ring)]"
        >
          {user.fullName ?? user.username}
        </Link>
        <div className="font-mono text-xs text-muted">
          @{user.username} {user.email}
        </div>
      </>
    ),
  },
  {
    id: 'roles',
    header: 'Roles',
    hideBelow: 'md',
    muted: true,
    sortValue: (u) => (u.roles ?? []).join(', '),
    render: (u) => formatRolesText(u.roles),
  },
  {
    id: 'organization',
    header: 'Organization',
    hideBelow: 'lg',
    sortValue: (u) => (u.organizationName ?? '').toLowerCase(),
    render: (u) => u.organizationName ?? '-',
  },
  {
    id: 'country',
    header: 'Country',
    hideBelow: 'xl',
    muted: true,
    sortValue: (u) => (u.country ?? '').toLowerCase(),
    render: (u) => u.country ?? '-',
  },
  {
    id: 'joined',
    header: 'Joined',
    align: 'end',
    nowrap: true,
    muted: true,
    sortValue: (u) => (u.createdAt ? new Date(u.createdAt).getTime() : 0),
    render: (u) => formatDate(u.createdAt),
  },
];

export function AdminUserTable({ users, isLoading }: AdminUserTableProps) {
  if (isLoading) {
    return <AdminUserTableSkeleton />;
  }

  if (users.length === 0) {
    return <EmptyState icon="users" title="No users match these filters" />;
  }

  return <DataTable label="Users" rows={users} rowKey={(u) => u.userId} columns={columns} />;
}

export default AdminUserTable;
