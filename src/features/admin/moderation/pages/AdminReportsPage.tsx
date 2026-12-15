import { formatDateTime } from '@/shared/utils';
import '../styles/moderation-admin.css';
import { useState } from 'react';
import {
  Checkbox,
  Clamp,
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
import { mutationStatus, useUrlState } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminReportsSkeleton } from './AdminReportsSkeleton';
import { useAdminReports } from '../hooks/useAdminModeration';
import { MODERATION_PAGE_SIZE, type ModerationScopeKind } from '../services';
import { ModerationStatus } from '../components/ModerationStatus';
import { reportStatus } from '../components/moderationStatusInfo';
import type { AdminReportDto } from '../types';

// SCR-F8-12: report queue. Start review claims a pending report; resolve can also take the reported
// comment or review down; dismiss closes it with no change. Reporters are notified on both, and
// every step is confirmed first. The queue is read-only for everyone without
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

const REMOVE_WORD: Record<string, string> = {
  comment: 'Hide the comment',
  review: 'Delete the review',
};

const isAppeal = (report: AdminReportDto): boolean => report.reportReason === 'appeal';

function consequence(action: ReportAction, report: AdminReportDto, removeContent: boolean): string {
  if (isAppeal(report)) {
    return action === 'resolve'
      ? `The ${report.targetType} is restored for everyone and its author is told the appeal was accepted.`
      : `The ${report.targetType} stays removed, the decision becomes final and its author is told.`;
  }
  if (action === 'dismiss') {
    return `The report moves to the Dismissed tab, the ${report.targetType} stays as it is, and the reporter is told nothing was found.`;
  }
  if (removeContent) {
    return report.targetType === 'comment'
      ? 'The comment is hidden from everyone, its author is told, and the reporter is told it was removed. Hiding can be undone from the Reviews & comments tab.'
      : 'The review is deleted for good, the course rating is recalculated, its author is told, and the reporter is told it was removed.';
  }
  return `The report moves to the Resolved tab and the reporter is told it was reviewed. The ${report.targetType} is not changed.`;
}

/** `embedded`: rendered as a tab inside a hub page, which owns the title. */
export function AdminReportsPage({
  embedded = false,
  scope = 'platform',
}: { embedded?: boolean; scope?: ModerationScopeKind } = {}) {
  const [tab, setTab] = useUrlState<ReportTab>('tab', REPORT_TAB_IDS, 'pending');
  const [pending, setPending] = useState<PendingReportAction | null>(null);
  const [removeContent, setRemoveContent] = useState(false);
  const [page, setPage] = useState(1);
  const [lastTab, setLastTab] = useState(tab);
  if (lastTab !== tab) {
    setLastTab(tab);
    setPage(1);
  }
  const {
    query,
    resolve: resolveReport,
    dismiss: dismissReport,
    startReview,
  } = useAdminReports(tab, page, scope);

  const runPending = (): Promise<void> => {
    if (!pending) return Promise.resolve();
    const { action, report } = pending;
    const done =
      action === 'resolve'
        ? resolveReport.mutateAsync({ reportId: report.reportId, removeContent })
        : dismissReport.mutateAsync(report.reportId);
    return done.then(() => {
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
          <div className="font-medium text-card-foreground">
            {isAppeal(report) ? 'Appeal against a removal' : report.reportReason}
          </div>
          {report.description ? (
            <Clamp lines={2} className="text-xs text-muted">
              {report.description}
            </Clamp>
          ) : null}
          <div className="text-xs text-muted">
            By {report.reporter.fullName ?? `User ${report.reporter.userId}`}
          </div>
        </>
      ),
    },
    {
      id: 'target',
      header: 'Reported',
      hideBelow: 'md',
      render: (report) => (
        <>
          <div className="text-xs text-muted">
            {report.target?.label ?? report.targetType}
            {report.target?.authorName ? ` by ${report.target.authorName}` : ''}
            {report.target?.gone ? ' (already removed)' : ''}
          </div>
          {report.target?.excerpt ? (
            <Clamp lines={3} className="text-sm text-card-foreground">
              {report.target.excerpt}
            </Clamp>
          ) : null}
        </>
      ),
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
      render: (report) => formatDateTime(report.createdAt),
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
            {report.status === 'pending' ? (
              <IconButton
                icon="visibility"
                label={`Start reviewing report #${report.reportId}`}
                onClick={() =>
                  startReview.mutate(report.reportId, {
                    onSuccess: () => toast.success('Report is now under review.'),
                    onError: (error) =>
                      toast.error(getErrorMessage(error, 'Could not claim the report.')),
                  })
                }
              />
            ) : null}
            <IconButton
              icon="check-circle"
              label={
                isAppeal(report)
                  ? `Accept appeal #${report.reportId} and restore the content`
                  : `Resolve report #${report.reportId}`
              }
              status={
                resolveReport.variables?.reportId === report.reportId
                  ? mutationStatus(resolveReport)
                  : 'idle'
              }
              onClick={() => {
                setRemoveContent(false);
                setPending({ action: 'resolve', report });
              }}
            />
            <IconButton
              icon="x-circle"
              label={
                isAppeal(report)
                  ? `Reject appeal #${report.reportId}`
                  : `Dismiss report #${report.reportId}`
              }
              status={
                dismissReport.variables === report.reportId ? mutationStatus(dismissReport) : 'idle'
              }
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
        title={
          pending && isAppeal(pending.report)
            ? pending.action === 'dismiss'
              ? 'Reject this appeal?'
              : 'Accept this appeal?'
            : pending?.action === 'dismiss'
              ? 'Dismiss this report?'
              : 'Resolve this report?'
        }
        message={
          pending ? (
            <div className="grid gap-3">
              <span>
                Report #{pending.report.reportId}:{' '}
                {isAppeal(pending.report)
                  ? 'appeal against a removal'
                  : pending.report.reportReason}
                .
              </span>
              {pending.action === 'resolve' &&
              !isAppeal(pending.report) &&
              pending.report.target?.removable &&
              (scope === 'platform' || pending.report.targetType === 'comment') &&
              !pending.report.target.gone ? (
                <Checkbox
                  label={`${REMOVE_WORD[pending.report.targetType] ?? 'Remove the content'} as part of resolving`}
                  checked={removeContent}
                  onChange={(event) => setRemoveContent(event.target.checked)}
                />
              ) : null}
            </div>
          ) : (
            ''
          )
        }
        consequence={
          pending ? consequence(pending.action, pending.report, removeContent) : undefined
        }
        confirmLabel={
          pending && isAppeal(pending.report)
            ? pending.action === 'dismiss'
              ? 'Reject appeal'
              : 'Accept appeal'
            : pending?.action === 'dismiss'
              ? 'Dismiss report'
              : 'Resolve report'
        }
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
