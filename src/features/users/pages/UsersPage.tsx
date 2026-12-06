import { useState } from 'react';
import {
  Button,
  DataToolbar,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
} from '@/shared/components';
import { useDebounce } from '@/shared/hooks';
import { UsersPageSkeleton } from '../components/UsersPageSkeleton';
import { UsersTable } from '../components';
import { useUsers } from '../hooks';
import type { User } from '../types';

const PAGE_SIZE = 20;

export default function UsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 350);
  const [status, setStatus] = useState<User['status'] | ''>('');
  const [lastFilterKey, setLastFilterKey] = useState('|');
  const filterKey = `${debouncedSearch}|${status}`;
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey);
    setPage(1);
  }

  const { data, isLoading, isError, error, refetch, isRefetching, isPlaceholderData } = useUsers({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    status: status || undefined,
  });
  const users = data?.items ?? [];
  const filtersActive = search !== '' || status !== '';

  if (isLoading && !filtersActive && page === 1) return <UsersPageSkeleton />;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <PageHeader title="Users" />

      <DataToolbar>
        <SearchInput
          label="Search name, username, email"
          size="sm"
          className="min-w-0 flex-1 basis-56"
          value={search}
          onValueChange={setSearch}
        />
        <Select
          aria-label="Status"
          size="sm"
          inline
          value={status}
          onChange={(e) => setStatus(e.target.value as User['status'] | '')}
          options={[
            { value: 'ACTIVE', label: 'Active' },
            { value: 'INACTIVE', label: 'Inactive' },
            { value: 'SUSPENDED', label: 'Suspended' },
          ]}
          placeholder="All statuses"
        />
        {filtersActive ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch('');
              setStatus('');
            }}
          >
            Reset
          </Button>
        ) : null}
      </DataToolbar>

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
      ) : users.length === 0 ? (
        <EmptyState
          icon={filtersActive ? 'search' : 'users'}
          title={filtersActive ? 'No users match these filters' : 'No users found'}
        />
      ) : (
        <>
          <UsersTable users={users} busy={isPlaceholderData} />
          {data ? (
            <Pagination
              page={data.pagination.page}
              pageSize={data.pagination.limit}
              total={data.pagination.total}
              totalPages={data.pagination.totalPages}
              onPageChange={setPage}
              isLoading={isPlaceholderData}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
