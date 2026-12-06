import { useState } from 'react';
import {
  DataTable,
  EmptyState,
  ErrorState,
  Pagination,
  type DataTableColumn,
} from '@/shared/components';
import { LoginHistorySkeleton } from './LoginHistorySkeleton';
import { useLoginHistoryPage } from '@/features/auth/hooks';
import type { LoginHistoryEntry } from '@/features/auth/types';

const PAGE_SIZE = 20;

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString();
}

const columns: DataTableColumn<LoginHistoryEntry>[] = [
  {
    id: 'createdAt',
    header: 'Time',
    nowrap: true,
    className: 'font-medium',
    sortValue: (entry) => new Date(entry.createdAt).getTime(),
    render: (entry) => formatTime(entry.createdAt),
  },
  {
    id: 'loginType',
    header: 'Method',
    hideBelow: 'sm',
    muted: true,
    sortValue: (entry) => entry.loginType,
    render: (entry) => entry.loginType,
  },
  {
    id: 'outcome',
    header: 'Outcome',
    nowrap: true,
    sortValue: (entry) => (entry.isSuccessful ? 1 : 0),
    render: (entry) => (
      <span className={entry.isSuccessful ? 'text-success' : 'text-error'}>
        {entry.isSuccessful ? 'Success' : 'Failed'}
      </span>
    ),
  },
  {
    id: 'ipAddress',
    header: 'IP address',
    hideBelow: 'md',
    nowrap: true,
    muted: true,
    className: 'font-mono text-xs',
    render: (entry) => entry.ipAddress ?? '-',
  },
  {
    id: 'userAgent',
    header: 'User agent',
    hideBelow: 'xl',
    muted: true,
    render: (entry) =>
      entry.userAgent ? (
        <span className="line-clamp-1 text-xs" title={entry.userAgent}>
          {entry.userAgent}
        </span>
      ) : (
        '-'
      ),
  },
];

export default function LoginHistorySection() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch, isRefetching, isPlaceholderData } =
    useLoginHistoryPage(page, PAGE_SIZE);

  if (isLoading) return <LoginHistorySkeleton />;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title="No login activity yet" icon="audit-logs" />
      ) : (
        <>
          <DataTable
            label="Login history"
            rows={data.data}
            rowKey={(entry) => entry.loginId}
            columns={columns}
            busy={isPlaceholderData}
          />
          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            totalPages={data.totalPages}
            onPageChange={setPage}
            isLoading={isPlaceholderData}
          />
        </>
      )}
    </div>
  );
}
