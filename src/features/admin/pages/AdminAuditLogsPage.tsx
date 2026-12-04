import { useState, useEffect } from 'react';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Pagination,
  Select,
  SearchInput,
} from '@/shared/components';
import { useAdminAuditLogs, useAdminAuditMetadata } from '../hooks';
import { AdminAuditLogRowsSkeleton, AdminAuditLogsSkeleton } from './AdminAuditLogsSkeleton';

const PAGE_SIZE = 25;

function formatDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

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
    <div className="space-y-6 w-full min-w-0 max-w-full">
      <PageHeader title="Audit logs" />

      <Card>
        <div className="mb-4 flex w-full flex-wrap items-end gap-3">
          <SearchInput
            id="audit-search"
            className="min-w-0 flex-1 basis-56"
            label="Search admin, action, IP"
            value={draftSearch}
            onValueChange={setDraftSearch}
          />

          <Select
            id="audit-action"
            label="Action"
            inline
            value={filters.action}
            onChange={(e) => updateFilter({ action: e.target.value })}
            options={(metadata?.actions ?? []).map((act) => ({ value: act, label: act }))}
            placeholder="All actions"
          />

          <Select
            id="audit-target-type"
            label="Target"
            inline
            value={filters.targetType}
            onChange={(e) => updateFilter({ targetType: e.target.value })}
            options={(metadata?.targetTypes ?? []).map((tt) => ({ value: tt, label: tt }))}
            placeholder="All targets"
          />

          <Input
            id="audit-from"
            type="date"
            label="From"
            className="w-auto"
            value={filters.from}
            onChange={(e) => updateFilter({ from: e.target.value })}
          />

          <Input
            id="audit-to"
            type="date"
            label="To"
            className="w-auto"
            value={filters.to}
            onChange={(e) => updateFilter({ to: e.target.value })}
          />

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset
            </Button>
          )}
        </div>

        {isError ? (
          <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
        ) : isLoading ? (
          <AdminAuditLogRowsSkeleton />
        ) : data && data.data.length === 0 ? (
          <EmptyState icon="history" title="No audit logs match these filters" />
        ) : data ? (
          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="text-xs text-muted">
                  <th className="px-3 py-2 font-medium">Timestamp</th>
                  <th className="px-3 py-2 font-medium">Actor</th>
                  <th className="px-3 py-2 font-medium">Action</th>
                  <th className="px-3 py-2 font-medium">Target</th>
                  <th className="px-3 py-2 font-medium">IP address</th>
                  <th className="px-3 py-2 font-medium">Changes payload</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((log) => (
                  <tr
                    key={log.logId}
                    className="[transition:background-color_var(--motion-color)] hover:bg-surface-hover"
                  >
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted">
                      {formatDate(log.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="font-semibold text-card-foreground">
                        {log.adminFullName ?? log.adminEmail}
                      </div>
                      {log.adminFullName && log.adminEmail && (
                        <div className="text-xs text-muted">{log.adminEmail}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <span className="font-semibold text-card-foreground text-xs">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted">
                      {log.targetType ? (
                        <span>
                          {log.targetType}
                          {log.targetId ? ` #${log.targetId}` : ''}
                        </span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted">
                      {log.ipAddress ?? '-'}
                    </td>
                    <td className="px-3 py-2.5 max-w-xs truncate">
                      {log.changes ? (
                        <span className="block max-w-sm truncate font-mono text-xs text-muted">
                          {typeof log.changes === 'string'
                            ? log.changes
                            : JSON.stringify(log.changes)}
                        </span>
                      ) : (
                        <span className="text-muted">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {data && data.totalPages > 1 && (
          <div className="mt-4">
            <Pagination
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
              totalPages={data.totalPages}
              onPageChange={(next) => updateFilter({ page: next })}
            />
          </div>
        )}
      </Card>
    </div>
  );
}

export default AdminAuditLogsPage;
