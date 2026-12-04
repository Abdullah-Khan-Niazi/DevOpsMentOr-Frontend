import '../styles/labs.css';
import { useState, useMemo } from 'react';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  SortableHeader,
  toast,
} from '@/shared/components';
import { useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { useAdminLabInstances } from '../hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { labsService } from '../services';
import { AdminLabInstancesSkeleton } from './AdminLabInstancesSkeleton';

const PAGE_SIZE = 20;

type SortColumn = 'instanceId' | 'username' | 'labName' | 'status' | 'assignedIp' | 'expiresAt';
type SortDirection = 'asc' | 'desc';

const STATUS_OPTIONS = [
  { value: 'running', label: 'running' },
  { value: 'pending', label: 'pending' },
  { value: 'stopped', label: 'stopped' },
  { value: 'terminated', label: 'terminated' },
  { value: 'error', label: 'error' },
];

/** LAB-22: instance fleet - filter by status/search and force-terminate. */
export function AdminLabInstancesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');

  const [terminatingId, setTerminatingId] = useState<number | null>(null);
  const [pendingTerminateId, setPendingTerminateId] = useState<number | null>(null);

  const [sortCol, setSortCol] = useState<SortColumn>('instanceId');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');

  const { data, isLoading, isError, error, refetch, isRefetching } = useAdminLabInstances(
    page,
    PAGE_SIZE,
    status || undefined,
    search || undefined,
  );

  const handleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir('asc');
    }
  };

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

  const instances = useMemo(() => data?.instances ?? [], [data]);
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const sortedInstances = useMemo(() => {
    const list = [...instances];
    list.sort((a, b) => {
      let valA: string | number = '';
      let valB: string | number = '';

      switch (sortCol) {
        case 'instanceId':
          valA = a.instanceId;
          valB = b.instanceId;
          break;
        case 'username':
          valA = (a.username ?? `user#${a.userId}`).toLowerCase();
          valB = (b.username ?? `user#${b.userId}`).toLowerCase();
          break;
        case 'labName':
          valA = (a.labName ?? `lab#${a.labId}`).toLowerCase();
          valB = (b.labName ?? `lab#${b.labId}`).toLowerCase();
          break;
        case 'status':
          valA = a.status;
          valB = b.status;
          break;
        case 'assignedIp':
          valA = a.assignedIp ?? '';
          valB = b.assignedIp ?? '';
          break;
        case 'expiresAt':
          valA = a.expiresAt ? new Date(a.expiresAt).getTime() : 0;
          valB = b.expiresAt ? new Date(b.expiresAt).getTime() : 0;
          break;
      }

      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }, [instances, sortCol, sortDir]);

  if (isLoading) {
    return <AdminLabInstancesSkeleton />;
  }

  const sortProps = { activeColumn: sortCol, direction: sortDir, onSort: handleSort };

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      <PageHeader
        title="Lab instances"
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refetch()}
            isLoading={isRefetching}
          >
            Refresh fleet
          </Button>
        }
      />

      <Card>
        {/* Filter toolbar wraps on narrow screens */}
        <div className="mb-4 flex flex-wrap items-center gap-2 w-full">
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

          {(search || status) && (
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
        </div>

        {isError ? (
          <ErrorState
            title="Could not load instances"
            message={error.message}
            onRetry={() => void refetch()}
            retrying={isRefetching}
          />
        ) : sortedInstances.length === 0 ? (
          <EmptyState title="No lab instances found" icon="server" />
        ) : (
          <>
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full text-left text-xs font-mono border-collapse">
                <thead>
                  <tr className="text-muted">
                    <SortableHeader<SortColumn>
                      column="instanceId"
                      className="px-3 py-2 font-medium"
                      {...sortProps}
                    >
                      Instance ID
                    </SortableHeader>
                    <SortableHeader<SortColumn>
                      column="username"
                      className="px-3 py-2 font-medium"
                      {...sortProps}
                    >
                      Learner
                    </SortableHeader>
                    <SortableHeader<SortColumn>
                      column="labName"
                      className="px-3 py-2 font-medium"
                      {...sortProps}
                    >
                      Lab
                    </SortableHeader>
                    <SortableHeader<SortColumn>
                      column="status"
                      className="px-3 py-2 font-medium"
                      {...sortProps}
                    >
                      Status
                    </SortableHeader>
                    <SortableHeader<SortColumn>
                      column="assignedIp"
                      className="px-3 py-2 font-medium"
                      {...sortProps}
                    >
                      Assigned IP
                    </SortableHeader>
                    <SortableHeader<SortColumn>
                      column="expiresAt"
                      className="px-3 py-2 font-medium"
                      {...sortProps}
                    >
                      Expires
                    </SortableHeader>
                    <th className="px-3 py-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="enter-stagger">
                  {sortedInstances.map((instance) => (
                    <tr
                      key={instance.instanceId}
                      className="[transition:background-color_var(--motion-color)] hover:bg-(--surface-hover) active:bg-(--surface-pressed)"
                    >
                      <td className="px-3 py-2.5 whitespace-nowrap text-muted">
                        #{instance.instanceId}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap font-semibold text-card-foreground">
                        {instance.username ?? `user#${instance.userId}`}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-muted">
                        {instance.labName ?? `lab#${instance.labId ?? '?'}`}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap font-mono text-xs">
                        <span
                          className={
                            instance.status === 'running'
                              ? 'font-semibold text-success'
                              : 'text-muted'
                          }
                        >
                          {instance.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-muted">
                        {instance.assignedIp ?? '-'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-muted">
                        {instance.expiresAt ? new Date(instance.expiresAt).toLocaleString() : '-'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right">
                        {instance.status !== 'terminated' && (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setPendingTerminateId(instance.instanceId)}
                            isLoading={terminatingId === instance.instanceId}
                            disabled={terminatingId !== null}
                          >
                            Terminate
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex justify-end">
              <Pagination
                page={page}
                pageSize={PAGE_SIZE}
                total={total}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </Card>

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
