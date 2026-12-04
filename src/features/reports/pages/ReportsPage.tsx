import { EmptyState, ErrorState, LoadingState, PageHeader } from '@/shared/components';
import { ReportsList } from '../components';
import { useReports } from '../hooks';

export default function ReportsPage() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useReports();
  const reports = data ?? [];

  if (isLoading) {
    return (
      <div aria-busy="true">
        <PageHeader title="Reports" />
        <LoadingState label="Loading reports" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Reports" />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
      ) : null}

      {!isLoading && !isError && reports.length === 0 ? (
        <EmptyState title="No reports yet" />
      ) : null}

      {!isLoading && !isError && reports.length > 0 ? <ReportsList reports={reports} /> : null}
    </div>
  );
}
