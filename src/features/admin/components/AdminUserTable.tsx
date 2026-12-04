import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, SortableHeader, type SortDirection } from '@/shared/components';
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

type SortColumn = 'user' | 'roles' | 'organization' | 'country' | 'joined';

interface AdminUserTableProps {
  users: AdminUserListItem[];
  isLoading: boolean;
}

export function AdminUserTable({ users, isLoading }: AdminUserTableProps) {
  const [sortColumn, setSortColumn] = useState<SortColumn>('joined');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const sortedUsers = useMemo(() => {
    const list = [...users];
    list.sort((a, b) => {
      let cmp = 0;
      switch (sortColumn) {
        case 'user': {
          const nameA = (a.fullName ?? a.username).toLowerCase();
          const nameB = (b.fullName ?? b.username).toLowerCase();
          cmp = nameA.localeCompare(nameB);
          break;
        }
        case 'roles': {
          const rolesA = (a.roles ?? []).join(', ');
          const rolesB = (b.roles ?? []).join(', ');
          cmp = rolesA.localeCompare(rolesB);
          break;
        }
        case 'organization': {
          const orgA = (a.organizationName ?? '').toLowerCase();
          const orgB = (b.organizationName ?? '').toLowerCase();
          cmp = orgA.localeCompare(orgB);
          break;
        }
        case 'country': {
          const cA = (a.country ?? '').toLowerCase();
          const cB = (b.country ?? '').toLowerCase();
          cmp = cA.localeCompare(cB);
          break;
        }
        case 'joined': {
          const tA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const tB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          cmp = tA - tB;
          break;
        }
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [users, sortColumn, sortDirection]);

  if (isLoading) {
    return <AdminUserTableSkeleton />;
  }

  if (users.length === 0) {
    return <EmptyState icon="users" title="No users match these filters" />;
  }

  return (
    <div className="w-full max-w-full overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="text-xs text-muted">
            <SortableHeader
              column="user"
              activeColumn={sortColumn}
              direction={sortDirection}
              onSort={handleSort}
              className="px-3 py-2 font-medium text-left"
            >
              User
            </SortableHeader>
            <SortableHeader
              column="roles"
              activeColumn={sortColumn}
              direction={sortDirection}
              onSort={handleSort}
              className="px-3 py-2 font-medium text-left"
            >
              Roles
            </SortableHeader>
            <SortableHeader
              column="organization"
              activeColumn={sortColumn}
              direction={sortDirection}
              onSort={handleSort}
              className="px-3 py-2 font-medium text-left"
            >
              Organization
            </SortableHeader>
            <SortableHeader
              column="country"
              activeColumn={sortColumn}
              direction={sortDirection}
              onSort={handleSort}
              className="px-3 py-2 font-medium text-left"
            >
              Country
            </SortableHeader>
            <SortableHeader
              column="joined"
              activeColumn={sortColumn}
              direction={sortDirection}
              onSort={handleSort}
              className="px-3 py-2 font-medium text-right"
            >
              Joined
            </SortableHeader>
          </tr>
        </thead>
        <tbody>
          {sortedUsers.map((user) => (
            <tr
              key={user.userId}
              className="group [transition:background-color_var(--motion-color)] hover:bg-surface-hover"
            >
              <td className="relative px-3 py-3">
                <Link
                  to={ROUTES.ADMIN_USER_DETAIL.replace(':userId', String(user.userId))}
                  className="block rounded-sm font-medium text-card-foreground outline-none [transition:color_var(--motion-color)] after:absolute after:inset-0 group-hover:text-brand-600 focus-visible:[box-shadow:var(--focus-ring)]"
                >
                  {user.fullName ?? user.username}
                </Link>
                <div className="text-xs text-muted">
                  @{user.username} {user.email}
                </div>
              </td>
              <td className="px-3 py-3 text-card-foreground text-xs font-normal">
                {formatRolesText(user.roles)}
              </td>
              <td className="px-3 py-3 text-card-foreground text-xs font-normal">
                {user.organizationName ?? '-'}
              </td>
              <td className="px-3 py-3 text-xs text-muted">{user.country ?? '-'}</td>
              <td className="px-3 py-3 text-right text-xs text-muted tabular-nums">
                {formatDate(user.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default AdminUserTable;
