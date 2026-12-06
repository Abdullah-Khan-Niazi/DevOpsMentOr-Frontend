import '../styles/moderation-admin.css';
import { useState } from 'react';
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  Pagination,
  TabSwitcher,
  type DataTableColumn,
  type TabSwitcherItem,
  toast,
} from '@/shared/components';
import { useUrlState } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminReportsSkeleton } from './AdminReportsSkeleton';
import { useAdminReports } from '../hooks/useAdminModeration';
import { MODERATION_PAGE_SIZE } from '../services';
import { ModerationStatus } from '../components/ModerationStatus';
import { reportStatus } from '../components/moderationStatusInfo';
import type { AdminReportDto } from '../types';

// SCR-F8-12: report queue. Resolve and dismiss per row; both change the report's status and
// are confirmed first. The queue is read-only for everyone without
// `platform.content.moderate` (route guard and backend 403).

const REPORT_TAB_IDS = ['pending', 'reviewing', 'resolved', 'dismissed'] as const;
type ReportTab = (typeof REPORT_TAB_IDS)[number];

const REPORT_TABS: ReadonlyArray<TabSwitcherItem<ReportTab>> = [
  { id: 'pending', label: 'Pending', icon: 'pending' },
  { id: 'reviewing', label: 'Reviewing', icon: 'visibility' },
  { id: 'resolved', label: 'Resolved', icon: 'check-circle' },
  { id: 'dismissed', label: 'Dismissed', icon: 'x-circle' },
];

type ReportAction = 'resolve' | 'dismiss';

interface PendingReportAction {
  action: ReportAction;
  report: AdminReportDto;
}

const CONSEQUENCE: Record<ReportAction, (report: AdminReportDto) => string> = {
  resolve: (report) =>
    `The report moves to the Resolved tab. The reported ${report.targetType} #${report.targetId} is not changed by this step.`,
  dismiss: (report) =>
    `The report moves to the Dismissed tab and no action is taken on the reported ${report.targetType} #${report.targetId}.`,
};

/** `embedded`: rendered as a tab inside a hub page, which owns the title. */
export function AdminReportsPage({ embedded = false }: { embedded?: boolean } = {}) {
  const [tab, setTab] = useUrlState<ReportTab>('tab', REPORT_TAB_IDS, 'pending');
  const [pending, setPending] = useState<PendingReportAction | null>(null);
  const [page, setPage] = useState(1);
  const [lastTab, setLastTab] = useState(tab);
  if (lastTab !== tab) {
    setLastTab(tab);
    setPage(1);
  }
  const { query, resolve: resolveReport, dismiss: dismissReport } = useAdminReports(tab, page);
  const busy = resolveReport.isPending || dismissReport.isPending;

  const runPending = (): Promise<void> => {
    if (!pending) return Promise.resolve();
    const { action, report } = pending;
    const mutation = action === 'resolve' ? resolveReport : dismissReport;
    return mutation.mutateAsync(report.reportId).then(() => {
      setPending(null);
      toast.success(action === 'resolve' ? 'Report resolved.' : 'Report dismissed.');
    });
  };

  const columns: DataTableColumn<AdminReportDto>[] = [
    {
      id: 'report',
      header: 'Report',
      render: (report) => (
        <>
          <div className="font-medium text-card-foreground">{report.reportReason}</div>
          {report.description ? (
            <div className="line-clamp-2 text-xs text-muted">{report.description}</div>
          ) : null}
          <div className="text-xs text-muted">
            By {report.reporter.fullName ?? `User ${report.reporter.userId}`}
          </div>
        </>
      ),
    },
    {
      id: 'target',
      header: 'Target',
      hideBelow: 'md',
      nowrap: true,
      muted: true,
      className: 'font-mono text-xs',
      sortValue: (report) => `${report.targetType}-${report.targetId}`,
      render: (report) => `${report.targetType} #${report.targetId}`,
    },
    {
      id: 'status',
      header: 'Status',
      hideBelow: 'sm',
      render: (report) => <ModerationStatus {...reportStatus(report.status)} />,
    },
    {
      id: 'createdAt',
      header: 'Reported',
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      sortValue: (report) => new Date(report.createdAt).getTime(),
      render: (report) => new Date(report.createdAt).toLocaleString(),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      nowrap: true,
      render: (report) =>
        report.status !== 'resolved' && report.status !== 'dismissed' ? (
          <div className="flex items-center justify-end gap-1">
            <IconButton
              icon="check-circle"
              label={`Resolve report #${report.reportId}`}
              disabled={busy}
              isLoading={resolveReport.isPending && resolveReport.variables === report.reportId}
              onClick={() => setPending({ action: 'resolve', report })}
            />
            <IconButton
              icon="x-circle"
              label={`Dismiss report #${report.reportId}`}
              disabled={busy}
              isLoading={dismissReport.isPending && dismissReport.variables === report.reportId}
              onClick={() => setPending({ action: 'dismiss', report })}
            />
          </div>
        ) : null,
    },
  ];

  return (
    <div className="moderation-admin-page">
      {embedded ? null : <PageHeader title="Report queue" />}

      <TabSwitcher items={REPORT_TABS} value={tab} onChange={setTab} ariaLabel="Report status" />

      {query.isError ? (
        <ErrorState
          title="Could not load reports"
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : query.isLoading ? (
        <AdminReportsSkeleton />
      ) : query.data && query.data.data.length > 0 ? (
        <>
          <DataTable
            label="Reports"
            rows={query.data.data}
            rowKey={(report) => report.reportId}
            columns={columns}
            busy={query.isPlaceholderData}
          />
          <Pagination
            page={query.data.page}
            pageSize={MODERATION_PAGE_SIZE}
            total={query.data.total}
            totalPages={Math.ceil(query.data.total / MODERATION_PAGE_SIZE)}
            onPageChange={setPage}
            isLoading={query.isPlaceholderData}
          />
        </>
      ) : (
        <EmptyState icon="flag" title="No reports in this view" />
      )}

      <ConfirmDialog
        open={pending !== null}
        tone="warning"
        title={pending?.action === 'dismiss' ? 'Dismiss this report?' : 'Resolve this report?'}
        message={
          pending ? `Report #${pending.report.reportId}: ${pending.report.reportReason}.` : ''
        }
        consequence={pending ? CONSEQUENCE[pending.action](pending.report) : undefined}
        confirmLabel={pending?.action === 'dismiss' ? 'Dismiss report' : 'Resolve report'}
        statusLabels={{
          loading: pending?.action === 'dismiss' ? 'Dismissing…' : 'Resolving…',
          success: 'Done',
          error: "Couldn't update",
        }}
        onCancel={() => setPending(null)}
        onConfirm={runPending}
        onError={(error) =>
          toast.error(getErrorMessage(error, 'Could not update the report. Try again.'))
        }
      />
    </div>
  );
}

export default AdminReportsPage;
