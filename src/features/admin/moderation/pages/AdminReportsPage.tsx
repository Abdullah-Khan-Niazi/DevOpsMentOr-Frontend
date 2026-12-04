import '../styles/moderation-admin.css';
import { useState } from 'react';
import {
  Button,
  type ButtonStatus,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  TabSwitcher,
  type TabSwitcherItem,
  toast,
} from '@/shared/components';
import { useUrlState } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminReportsSkeleton } from './AdminReportsSkeleton';
import { useAdminReports } from '../hooks/useAdminModeration';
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

function rowStatus(mutation: { status: string; variables: unknown }, id: number): ButtonStatus {
  if (mutation.variables !== id) return 'idle';
  if (mutation.status === 'pending') return 'loading';
  if (mutation.status === 'success') return 'success';
  if (mutation.status === 'error') return 'error';
  return 'idle';
}

const CONSEQUENCE: Record<ReportAction, (report: AdminReportDto) => string> = {
  resolve: (report) =>
    `The report moves to the Resolved tab. The reported ${report.targetType} #${report.targetId} is not changed by this step.`,
  dismiss: (report) =>
    `The report moves to the Dismissed tab and no action is taken on the reported ${report.targetType} #${report.targetId}.`,
};

export function AdminReportsPage() {
  const [tab, setTab] = useUrlState<ReportTab>('tab', REPORT_TAB_IDS, 'pending');
  const [pending, setPending] = useState<PendingReportAction | null>(null);
  const { query, resolve: resolveReport, dismiss: dismissReport } = useAdminReports(tab, 1);

  const runPending = (): Promise<void> => {
    if (!pending) return Promise.resolve();
    const { action, report } = pending;
    const mutation = action === 'resolve' ? resolveReport : dismissReport;
    return mutation.mutateAsync(report.reportId).then(() => {
      setPending(null);
      toast.success(action === 'resolve' ? 'Report resolved.' : 'Report dismissed.');
    });
  };

  return (
    <div className="moderation-admin-page">
      <PageHeader title="Report queue" />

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
        <div className="moderation-admin-page__list">
          {query.data.data.map((report) => {
            const actionable = report.status !== 'resolved' && report.status !== 'dismissed';
            const busy = resolveReport.isPending || dismissReport.isPending;
            return (
              <Card key={report.reportId} className="moderation-item">
                <div className="moderation-item__head">
                  <span className="moderation-item__author">
                    {report.reporter.fullName ?? `User ${report.reporter.userId}`}
                  </span>
                  <ModerationStatus {...reportStatus(report.status)} />
                </div>
                <p className="moderation-item__meta flex flex-wrap items-center gap-3">
                  <span>
                    {report.targetType} #{report.targetId}
                  </span>
                  <span>{report.reportReason}</span>
                  <span>{new Date(report.createdAt).toLocaleString()}</span>
                </p>
                {report.description ? (
                  <p className="moderation-item__content">{report.description}</p>
                ) : null}
                {actionable ? (
                  <div className="moderation-item__actions">
                    <Button
                      size="sm"
                      onClick={() => setPending({ action: 'resolve', report })}
                      status={rowStatus(resolveReport, report.reportId)}
                      statusLabels={{
                        loading: 'Resolving…',
                        success: 'Resolved',
                        error: "Couldn't resolve",
                      }}
                      disabled={busy}
                    >
                      Resolve
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setPending({ action: 'dismiss', report })}
                      status={rowStatus(dismissReport, report.reportId)}
                      statusLabels={{
                        loading: 'Dismissing…',
                        success: 'Dismissed',
                        error: "Couldn't dismiss",
                      }}
                      disabled={busy}
                    >
                      Dismiss
                    </Button>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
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
