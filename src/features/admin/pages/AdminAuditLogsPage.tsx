import { useState, useEffect } from 'react';
import {
  Button,
  DataTable,
  DataToolbar,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Pagination,
  Select,
  SearchInput,
  type DataTableColumn,
} from '@/shared/components';
import type { AuditLogItem } from '../types';
import { useAdminAuditLogs, useAdminAuditMetadata } from '../hooks';
import { AdminAuditLogRowsSkeleton, AdminAuditLogsSkeleton } from './AdminAuditLogsSkeleton';

const PAGE_SIZE = 20;

function formatDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatChanges(changes: AuditLogItem['changes']): string {
  if (!changes) return '-';
  return typeof changes === 'string' ? changes : JSON.stringify(changes);
}

const columns: DataTableColumn<AuditLogItem>[] = [
  {
    id: 'createdAt',
    header: 'Timestamp',
    nowrap: true,
    muted: true,
    render: (log) => formatDate(log.createdAt),
  },
  {
    id: 'actor',
    header: 'Actor',
    render: (log) => (
      <>
        <div className="font-medium text-card-foreground">
          {log.adminFullName ?? log.adminEmail}
        </div>
        {log.adminFullName && log.adminEmail ? (
          <div className="font-mono text-xs text-muted">{log.adminEmail}</div>
        ) : null}
      </>
    ),
  },
  {
    id: 'action',
    header: 'Action',
    className: 'font-mono text-xs',
    render: (log) => log.action,
  },
  {
    id: 'target',
    header: 'Target',
    hideBelow: 'md',
    muted: true,
    render: (log) =>
      log.targetType ? `${log.targetType}${log.targetId ? ` #${log.targetId}` : ''}` : '-',
  },
  {
    id: 'ip',
    header: 'IP address',
    hideBelow: 'lg',
    nowrap: true,
    muted: true,
    className: 'font-mono text-xs',
    render: (log) => log.ipAddress ?? '-',
  },
  {
    id: 'changes',
    header: 'Changes',
    hideBelow: 'xl',
    render: (log) => {
      const text = formatChanges(log.changes);
      return (
        <span className="line-clamp-2 font-mono text-xs text-muted" title={text}>
          {text}
        </span>
      );
    },
  },
];

interface AppliedFilters {
  page: number;
  search: string;
  action: string;
  targetType: string;
  from: string;
  to: string;
}

export function AdminAuditLogsPage() {
  const [draftSearch, setDraftSearch] = useState('');
  const [filters, setFilters] = useState<AppliedFilters>({
    page: 1,
    search: '',
    action: '',
    targetType: '',
    from: '',
    to: '',
  });

  const { data: metadata } = useAdminAuditMetadata();

  // Debounced search input
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = draftSearch.trim();
      if (trimmed !== filters.search) {
        setFilters((prev) => ({ ...prev, search: trimmed, page: 1 }));
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [draftSearch, filters.search]);

  const { data, isLoading, isError, error, refetch, isRefetching } = useAdminAuditLogs({
    page: filters.page,
    pageSize: PAGE_SIZE,
    search: filters.search || undefined,
    action: filters.action || undefined,
    targetType: filters.targetType || undefined,
    from: filters.from || undefined,
    to: filters.to || undefined,
  });

  const updateFilter = (patch: Partial<AppliedFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }));
  };

  const resetFilters = () => {
    setDraftSearch('');
    setFilters({
      page: 1,
      search: '',
      action: '',
      targetType: '',
      from: '',
      to: '',
    });
  };

  const hasActiveFilters = Boolean(
    filters.search || filters.action || filters.targetType || filters.from || filters.to,
  );

  if (isLoading && !hasActiveFilters && filters.page === 1) return <AdminAuditLogsSkeleton />;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <PageHeader title="Audit logs" />

      <DataToolbar>
        <SearchInput
          id="audit-search"
          size="sm"
          className="min-w-0 flex-1 basis-56"
          label="Search admin, action, IP"
          value={draftSearch}
          onValueChange={setDraftSearch}
        />

        <Select
          id="audit-action"
          aria-label="Action"
          size="sm"
          inline
          value={filters.action}
          onChange={(e) => updateFilter({ action: e.target.value })}
          options={(metadata?.actions ?? []).map((act) => ({ value: act, label: act }))}
          placeholder="All actions"
        />

        <Select
          id="audit-target-type"
          aria-label="Target"
          size="sm"
          inline
          value={filters.targetType}
          onChange={(e) => updateFilter({ targetType: e.target.value })}
          options={(metadata?.targetTypes ?? []).map((tt) => ({ value: tt, label: tt }))}
          placeholder="All targets"
        />

        <div className="w-40 shrink-0">
          <Input
            id="audit-from"
            type="date"
            aria-label="From date"
            size="sm"
            value={filters.from}
            onChange={(e) => updateFilter({ from: e.target.value })}
          />
        </div>

        <div className="w-40 shrink-0">
          <Input
            id="audit-to"
            type="date"
            aria-label="To date"
            size="sm"
            value={filters.to}
            onChange={(e) => updateFilter({ to: e.target.value })}
          />
        </div>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Reset
          </Button>
        )}
      </DataToolbar>

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
      ) : isLoading ? (
        <AdminAuditLogRowsSkeleton />
      ) : data && data.data.length === 0 ? (
        <EmptyState icon="history" title="No audit logs match these filters" />
      ) : data ? (
        <>
          <DataTable
            label="Audit logs"
            rows={data.data}
            rowKey={(log) => log.logId}
            columns={columns}
            busy={isRefetching}
          />
          <Pagination
            page={data.page}
            pageSize={data.pageSize}
            total={data.total}
            totalPages={data.totalPages}
            onPageChange={(next) => updateFilter({ page: next })}
          />
        </>
      ) : null}
    </div>
  );
}

export default AdminAuditLogsPage;
