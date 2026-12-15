import '../styles/labs.css';
import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  DataTable,
  DataToolbar,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  toast,
  type DataTableColumn,
} from '@/shared/components';
import { useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { useDebounce } from '@/shared/hooks';
import { useAdminLabInstances } from '../hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { labsService } from '../services';
import type { AdminInstanceDto } from '../types';
import { AdminLabInstancesSkeleton } from './AdminLabInstancesSkeleton';

const PAGE_SIZE = 20;

const STATUS_OPTIONS = [
  { value: 'running', label: 'running' },
  { value: 'pending', label: 'pending' },
  { value: 'stopped', label: 'stopped' },
  { value: 'terminated', label: 'terminated' },
  { value: 'error', label: 'error' },
];

/** LAB-22: instance fleet - filter by status/search and force-terminate. */
/** `embedded`: rendered as a tab inside a hub page, which owns the title. */
export function AdminLabInstancesPage({ embedded = false }: { embedded?: boolean } = {}) {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 350);

  const [terminatingId, setTerminatingId] = useState<number | null>(null);
  const [pendingTerminateId, setPendingTerminateId] = useState<number | null>(null);

  const { data, isLoading, isError, error, refetch, isRefetching, isPlaceholderData } =
    useAdminLabInstances(page, PAGE_SIZE, status || undefined, debouncedSearch || undefined);

  const invalidate = (): void => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminLabs.instancesRoot });
  };

  const terminate = (instanceId: number): void => {
    setTerminatingId(instanceId);
    labsService
      .adminTerminateInstance(instanceId)
      .then(() => {
        toast.success(`Instance ${instanceId} terminated.`);
        invalidate();
      })
      .catch((err: unknown) => {
        toast.error(
          `Instance ${instanceId} was not terminated. ${getErrorMessage(err, 'The server did not respond.')} Try again.`,
        );
      })
      .finally(() => {
        setTerminatingId(null);
        setPendingTerminateId(null);
      });
  };

  if (isLoading) {
    return <AdminLabInstancesSkeleton />;
  }

  const instances = data?.instances ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtersActive = search !== '' || status !== '';

  const columns: DataTableColumn<AdminInstanceDto>[] = [
    {
      id: 'learner',
      header: 'Learner',
      sortValue: (i) => (i.username ?? `user#${i.userId}`).toLowerCase(),
      render: (i) => (
        <>
          <div className="font-medium text-card-foreground">{i.username ?? `user#${i.userId}`}</div>
          <div className="font-mono text-xs text-muted">#{i.instanceId}</div>
        </>
      ),
    },
    {
      id: 'labName',
      header: 'Lab',
      hideBelow: 'md',
      muted: true,
      sortValue: (i) => (i.labName ?? (i.labId ? `lab#${i.labId}` : 'terminal')).toLowerCase(),
      render: (i) => i.labName ?? (i.labId ? `lab#${i.labId}` : 'Quiz terminal'),
    },
    {
      id: 'status',
      header: 'Status',
      nowrap: true,
      className: 'font-mono text-xs',
      sortValue: (i) => i.status,
      render: (i) => (
        <span className={i.status === 'running' ? 'font-semibold text-success' : 'text-muted'}>
          {i.status}
        </span>
      ),
    },
    {
      id: 'assignedIp',
      header: 'Assigned IP',
      hideBelow: 'xl',
      nowrap: true,
      muted: true,
      className: 'font-mono text-xs',
      sortValue: (i) => i.assignedIp ?? '',
      render: (i) => i.assignedIp ?? '-',
    },
    {
      id: 'expiresAt',
      header: 'Expires',
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      sortValue: (i) => (i.expiresAt ? new Date(i.expiresAt).getTime() : 0),
      render: (i) => (i.expiresAt ? new Date(i.expiresAt).toLocaleString() : '-'),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (i) =>
        i.status !== 'terminated' ? (
          <IconButton
            icon="stop"
            tone="danger"
            label={`Terminate instance ${i.instanceId}`}
            isLoading={terminatingId === i.instanceId}
            disabled={terminatingId !== null}
            onClick={() => setPendingTerminateId(i.instanceId)}
          />
        ) : null,
    },
  ];

  const refreshAction = (
    <Button
      variant="secondary"
      size="sm"
      iconName="refresh"
      onClick={() => void refetch()}
      isLoading={isRefetching && !isPlaceholderData}
    >
      Refresh fleet
    </Button>
  );

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      {embedded ? (
        <div className="flex justify-end">{refreshAction}</div>
      ) : (
        <PageHeader title="Lab instances" actions={refreshAction} />
      )}

      <DataToolbar>
        <SearchInput
          label="Search lab name or username"
          size="sm"
          className="min-w-0 flex-1 basis-56"
          value={search}
          onValueChange={(next) => {
            setSearch(next);
            setPage(1);
          }}
        />

        <Select
          aria-label="Filter by status"
          size="sm"
          inline
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          options={STATUS_OPTIONS}
          placeholder="All statuses"
        />

        {filtersActive && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch('');
              setStatus('');
              setPage(1);
            }}
          >
            Reset
          </Button>
        )}
      </DataToolbar>

      {isError ? (
        <ErrorState
          title="Could not load instances"
          error={error}
          onRetry={() => void refetch()}
          retrying={isRefetching}
        />
      ) : instances.length === 0 ? (
        <EmptyState
          title={filtersActive ? 'No lab instances match' : 'No lab instances found'}
          icon="server"
        />
      ) : (
        <>
          <DataTable
            label="Lab instances"
            rows={instances}
            rowKey={(i) => i.instanceId}
            columns={columns}
            busy={isPlaceholderData}
          />
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            isLoading={isPlaceholderData}
          />
        </>
      )}

      <ConfirmDialog
        open={pendingTerminateId !== null}
        title="Terminate instance?"
        message={`Instance ${pendingTerminateId ?? ''} will be terminated.`}
        consequence="The learner's session ends immediately and any unsaved terminal work is lost. This cannot be undone."
        tone="danger"
        confirmLabel="Terminate"
        isLoading={terminatingId !== null}
        onCancel={() => setPendingTerminateId(null)}
        onConfirm={() => {
          if (pendingTerminateId !== null) terminate(pendingTerminateId);
        }}
      />
    </div>
  );
}

export default AdminLabInstancesPage;
