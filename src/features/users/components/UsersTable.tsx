import { useState, useMemo } from 'react';
import type { User } from '../types';
import { Icon, SortableHeader } from '@/shared/components';

type SortColumn = 'name' | 'email' | 'role' | 'status';

interface UsersTableProps {
  users: User[];
}

export function UsersTable({ users }: UsersTableProps) {
  const [sortColumn, setSortColumn] = useState<SortColumn>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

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
        case 'name':
          cmp = (a.name ?? '').localeCompare(b.name ?? '');
          break;
        case 'email':
          cmp = (a.email ?? '').localeCompare(b.email ?? '');
          break;
        case 'role':
          cmp = (a.role ?? '').localeCompare(b.role ?? '');
          break;
        case 'status':
          cmp = (a.status ?? '').localeCompare(b.status ?? '');
          break;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [users, sortColumn, sortDirection]);

  return (
    <div className="overflow-x-auto rounded-md border border-border bg-card">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-surface/50">
          <tr>
            <SortableHeader
              column="name"
              activeColumn={sortColumn}
              direction={sortDirection}
              onSort={handleSort}
              className="px-4 py-3 text-left font-semibold text-xs text-muted"
            >
              Name
            </SortableHeader>
            <SortableHeader
              column="email"
              activeColumn={sortColumn}
              direction={sortDirection}
              onSort={handleSort}
              className="px-4 py-3 text-left font-semibold text-xs text-muted"
            >
              Email
            </SortableHeader>
            <SortableHeader
              column="role"
              activeColumn={sortColumn}
              direction={sortDirection}
              onSort={handleSort}
              className="px-4 py-3 text-left font-semibold text-xs text-muted"
            >
              Role
            </SortableHeader>
            <SortableHeader
              column="status"
              activeColumn={sortColumn}
              direction={sortDirection}
              onSort={handleSort}
              className="px-4 py-3 text-left font-semibold text-xs text-muted"
            >
              Status
            </SortableHeader>
          </tr>
        </thead>
        <tbody>
          {sortedUsers.map((user) => (
            <tr key={user.id} className="transition-colors hover:bg-[var(--surface-hover)]">
              <td className="px-4 py-3 font-medium text-card-foreground">{user.name}</td>
              <td className="px-4 py-3 text-muted font-mono text-xs">{user.email}</td>
              <td className="px-4 py-3 text-muted capitalize">{user.role}</td>
              <td className="px-4 py-3 capitalize text-muted">
                <span
                  className={`inline-flex items-center gap-1 text-sm font-medium ${
                    user.status === 'active' ? 'text-success' : 'text-muted-foreground'
                  }`}
                >
                  <Icon name={user.status === 'active' ? 'check-circle' : 'block'} size={16} />
                  {user.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
