import { formatDateTime } from '@/shared/utils';
import { useState, useEffect } from 'react';
import {
  Button,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Pagination,
  PropertyList,
  Select,
  SearchInput,
  type DataTableColumn,
} from '@/shared/components';
import { toast } from '@/shared/components';
import { getErrorMessage } from '@/shared/services/apiError';
import { adminService } from '../services/adminService';
import { BreakableEmail } from '../components/BreakableEmail';
import type { AuditLogItem } from '../types';
import { useAdminAuditLogs, useAdminAuditMetadata } from '../hooks';
import { AdminAuditLogRowsSkeleton, AdminAuditLogsSkeleton } from './AdminAuditLogsSkeleton';

const PAGE_SIZE = 20;

function formatChanges(changes: AuditLogItem['changes']): string {
  if (!changes) return '-';
  return typeof changes === 'string' ? changes : JSON.stringify(changes);
}

function formatTarget(log: AuditLogItem): string {
  return log.targetType ? `${log.targetType}${log.targetId ? ` #${log.targetId}` : ''}` : '-';
}

function prettyChanges(changes: AuditLogItem['changes']): string {
  if (!changes) return 'No changes were recorded.';
  if (typeof changes === 'string') return changes;
  try {
    return JSON.stringify(changes, null, 2);
  } catch {
    return String(changes);
  }
}

function Timestamp({ value }: { value: string }) {
  const [day, time] = formatDateTime(value).split(', ');
  return (
    <>
      <span className="whitespace-nowrap">{time ? `${day},` : day}</span>
      {time ? (
        <>
          {' '}
          <span className="whitespace-nowrap">{time}</span>
        </>
      ) : null}
    </>
  );
}

// Columns drop out as the screen narrows; whatever drops out stacks under the cell that stays
// (Timestamp under Actor, Target / IP / Changes under Action), so no field is ever unreachable.
const columns: DataTableColumn<AuditLogItem>[] = [
  {
    id: 'createdAt',
    header: 'Timestamp',
    hideBelow: 'md',
    muted: true,
    render: (log) => <Timestamp value={log.createdAt} />,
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
          <div className="font-mono text-xs text-muted">
            <BreakableEmail email={log.adminEmail} />
          </div>
        ) : null}
        <div className="mt-1 text-xs text-muted md:hidden">
          <Timestamp value={log.createdAt} />
        </div>
      </>
    ),
  },
  {
    id: 'action',
    header: 'Action',
    className: 'font-mono text-xs',
    render: (log) => (
      <>
        <div>
          {log.action.split('_').map((part, index) => (
            <span key={index}>
              {index > 0 ? (
                <>
                  _<wbr />
                </>
              ) : null}
              {part}
            </span>
          ))}
        </div>
        {/* Target, IP and changes have their own columns from md / lg / xl up; below that they stack here. */}
        {log.targetType ? <div className="text-muted md:hidden">{formatTarget(log)}</div> : null}
        {log.ipAddress ? <div className="text-muted lg:hidden">{log.ipAddress}</div> : null}
        {log.changes ? (
          <div className="line-clamp-2 break-all text-muted xl:hidden">
            {formatChanges(log.changes)}
          </div>
        ) : null}
      </>
    ),
  },
  {
    id: 'target',
    header: 'Target',
    hideBelow: 'md',
    muted: true,
    render: (log) => formatTarget(log),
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
        <span className="line-clamp-2 break-all font-mono text-xs text-muted" title={text}>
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

  const [selected, setSelected] = useState<AuditLogItem | null>(null);
  const [exporting, setExporting] = useState(false);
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

  const exportCsv = async () => {
    setExporting(true);
    try {
      const { blob, truncated } = await adminService.exportAuditLogs({
        search: filters.search || undefined,
        action: filters.action || undefined,
        targetType: filters.targetType || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(
        truncated
          ? 'Exported the newest 5,000 rows. Narrow the filters for the rest.'
          : 'Audit log exported.',
      );
    } catch (exportError) {
      toast.error(getErrorMessage(exportError, 'The export failed. Try again.'));
    } finally {
      setExporting(false);
    }
  };

  if (isLoading && !hasActiveFilters && filters.page === 1) return <AdminAuditLogsSkeleton />;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <PageHeader
        title="Audit logs"
        actions={
          <Button
            variant="secondary"
            size="sm"
            iconName="download"
            onClick={() => void exportCsv()}
            status={exporting ? 'loading' : 'idle'}
            statusLabels={{ loading: 'Exporting…' }}
          >
            Export CSV
          </Button>
        }
      />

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
            onRowClick={setSelected}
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

      <Drawer
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.action ?? 'Audit log entry'}
        size="md"
      >
        {selected ? (
          <div className="grid gap-4">
            <PropertyList
              items={[
                { label: 'When', value: formatDateTime(selected.createdAt) },
                {
                  label: 'Actor',
                  value: (
                    <span>
                      {selected.adminFullName ? `${selected.adminFullName}, ` : ''}
                      <BreakableEmail email={selected.adminEmail} />
                    </span>
                  ),
                },
                { label: 'Action', value: <span className="font-mono">{selected.action}</span> },
                { label: 'Target', value: formatTarget(selected) },
                { label: 'IP address', value: selected.ipAddress ?? '-' },
              ]}
            />
            <pre className="m-0 max-h-96 overflow-auto whitespace-pre-wrap font-mono text-xs text-muted [overflow-wrap:anywhere]">
              {prettyChanges(selected.changes)}
            </pre>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}

export default AdminAuditLogsPage;
