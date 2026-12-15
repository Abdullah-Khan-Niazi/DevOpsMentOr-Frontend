import { formatDateTime } from '@/shared/utils';
import { useState, useMemo } from 'react';
import {
  Button,
  Callout,
  DataToolbar,
  DatabaseView,
  ErrorState,
  Fab,
  NotionPage,
  NotionTitle,
  Pagination,
  SearchInput,
  Select,
  StatBlocks,
  TabSwitcher,
  ToggleBlock,
  type DatabaseColumn,
  type StatBlockItem,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import {
  ActivityLineChart,
  FluidFunnelChart,
  HatchedPieChart,
  PixelatedBarChart,
  type ActivityTrendPoint,
  type PixelatedBarPoint,
} from '../analytics/components';
import { SystemHealth } from '../components/SystemHealth';
import { useActivityTrend, useObservability } from '../analytics/hooks/useAnalytics';
import type { JobMetric } from '../analytics/types';
import { useAdminDashboard } from '../hooks';
import { AdminDashboardSkeleton } from './AdminDashboardSkeleton';

function formatRelative(value: string | null): string {
  if (!value) return 'Never';
  const diff = Date.now() - new Date(value).getTime();
  const future = diff < 0;
  const minutes = Math.round(Math.abs(diff) / 60_000);
  const span =
    minutes < 1
      ? 'under a minute'
      : minutes < 60
        ? `${minutes} min`
        : minutes < 1440
          ? `${Math.round(minutes / 60)} h`
          : `${Math.round(minutes / 1440)} d`;
  return future ? `in ${span}` : `${span} ago`;
}

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount.toFixed(0)} ${currency}`;
  }
}

const JOB_STATUS_TONE: Record<JobMetric['lastStatus'], string> = {
  succeeded: 'text-success',
  failed: 'text-error',
  running: 'text-muted',
  never: 'text-muted',
};

const jobColumns: DatabaseColumn<JobMetric>[] = [
  { id: 'job', header: 'Job', render: (j) => <span className="font-medium">{j.label}</span> },
  {
    id: 'status',
    header: 'Last run',
    render: (j) => (
      <span className={JOB_STATUS_TONE[j.lastStatus]}>
        {j.lastStatus === 'never'
          ? 'Not run yet'
          : `${j.lastStatus}, ${formatRelative(j.lastRunAt)}`}
      </span>
    ),
  },
  {
    id: 'runs',
    header: 'Runs (24 h)',
    alignEnd: true,
    hideBelow: 'md',
    render: (j) => `${j.succeeded.toLocaleString()} ok, ${j.failed.toLocaleString()} failed`,
  },
  {
    id: 'next',
    header: 'Next run',
    alignEnd: true,
    hideBelow: 'lg',
    render: (j) => formatRelative(j.nextRunAt),
  },
];

type AuditRow = NonNullable<
  ReturnType<typeof useAdminDashboard>['data']
>['recentAuditLogs'][number];
type AuditFilterCategory = 'ALL' | 'USER' | 'ORG' | 'AUTH' | 'SETTING';

export function AdminDashboardPage() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useAdminDashboard({
    refetchInterval: 30_000,
  });
  const [trendDays, setTrendDays] = useState<number>(14);
  const trend = useActivityTrend(trendDays);
  const observability = useObservability('24h');
  const obs = observability.data;

  // Single-column audit trail state
  const [auditSearch, setAuditSearch] = useState('');
  const [auditFilter, setAuditFilter] = useState<AuditFilterCategory>('ALL');
  const [auditPage, setAuditPage] = useState(1);
  const AUDIT_PAGE_SIZE = 8;

  // Format activity trend for multi-series line chart with clear axes
  const lineChartData: ActivityTrendPoint[] = useMemo(() => {
    if (!trend.data?.data) return [];
    return trend.data.data.map((item) => ({
      date: item.date.slice(5, 10), // MM-DD
      activeUsers: item.activeUsers,
      newSignups: item.newSignups,
      courseCompletions: item.courseCompletions,
    }));
  }, [trend.data]);

  // Time horizon for the Peak Traffic Density curve (Day, 7D, Month)
  const [trafficWindow, setTrafficWindow] = useState<'day' | '7d' | 'month'>('day');

  // Traffic density curve distribution in PKT (Day, 7D, Month)
  const trafficChartData: PixelatedBarPoint[] = useMemo(() => {
    if (!data?.kpis.peakActivity) return [];
    if (trafficWindow === '7d' && data.kpis.peakActivity.sevenDayDistribution) {
      return data.kpis.peakActivity.sevenDayDistribution.map((pt) => ({
        label: pt.label,
        value: pt.count,
      }));
    }
    if (trafficWindow === 'month' && data.kpis.peakActivity.thirtyDayDistribution) {
      return data.kpis.peakActivity.thirtyDayDistribution.map((pt) => ({
        label: pt.label,
        value: pt.count,
      }));
    }
    if (data.kpis.peakActivity.hourlyDistribution) {
      return data.kpis.peakActivity.hourlyDistribution.map((h) => ({
        label: h.label,
        value: h.count,
      }));
    }
    return [];
  }, [data, trafficWindow]);

  // Filter audit logs
  const filteredAuditLogs = useMemo(() => {
    if (!data?.recentAuditLogs) return [];
    return data.recentAuditLogs.filter((log) => {
      const matchesSearch =
        auditSearch === '' ||
        (log.adminEmail && log.adminEmail.toLowerCase().includes(auditSearch.toLowerCase())) ||
        (log.adminFullName &&
          log.adminFullName.toLowerCase().includes(auditSearch.toLowerCase())) ||
        log.action.toLowerCase().includes(auditSearch.toLowerCase()) ||
        String(log.targetId ?? '').includes(auditSearch);

      if (!matchesSearch) return false;

      if (auditFilter === 'ALL') return true;
      // Action names are lower-case snake_case ("assign_org_admin"); compare case-insensitively.
      const action = log.action.toLowerCase();
      const target = (log.targetType ?? '').toLowerCase();
      if (auditFilter === 'USER') return action.includes('user') || target === 'user';
      if (auditFilter === 'ORG') return action.includes('org') || target === 'organization';
      if (auditFilter === 'AUTH')
        return /login|logout|auth|session|password|2fa|token/.test(action);
      if (auditFilter === 'SETTING') return action.includes('setting') || target === 'setting';
      return true;
    });
  }, [data, auditSearch, auditFilter]);

  const paginatedLogs = useMemo(() => {
    const start = (auditPage - 1) * AUDIT_PAGE_SIZE;
    return filteredAuditLogs.slice(start, start + AUDIT_PAGE_SIZE);
  }, [filteredAuditLogs, auditPage]);

  const totalAuditPages = Math.max(1, Math.ceil(filteredAuditLogs.length / AUDIT_PAGE_SIZE));

  const hostTelemetry = data?.kpis?.hostTelemetry;

  if (isLoading) return <AdminDashboardSkeleton />;

  const pw = data?.kpis.pwnbox;
  const auditColumns: DatabaseColumn<AuditRow>[] = [
    { id: 'action', header: 'Action', render: (l) => l.action },
    {
      id: 'admin',
      header: 'Admin',
      hideBelow: 'md',
      render: (l) => l.adminFullName ?? l.adminEmail,
    },
    {
      id: 'target',
      header: 'Target',
      hideBelow: 'lg',
      render: (l) => `${l.targetType ?? 'system'}${l.targetId ? ` #${l.targetId}` : ''}`,
    },
    { id: 'time', header: 'When', alignEnd: true, render: (l) => formatDateTime(l.createdAt) },
  ];

  const host = data?.kpis.hostTelemetry;
  const obsDown = observability.isError;
  const pending = obsDown ? '–' : '…';
  const failedJobs = obs?.jobs.items.filter((job) => job.lastStatus === 'failed') ?? [];
  const errorRatePct = obs ? obs.requests.errorRate * 100 : 0;

  // Same primary-role buckets as the role pie below, so the two always agree.
  const segmentCount = (segment: string) =>
    data?.kpis.userSegmentation?.find((item) => item.segment === segment)?.count;
  const registeredHint =
    segmentCount('Individual Learners') !== undefined ||
    segmentCount('University Students') !== undefined
      ? `${segmentCount('Individual Learners') ?? 0} individual, ${segmentCount('University Students') ?? 0} org students`
      : `${data?.kpis.totalIndividualLearners ?? 0} individual, ${data?.kpis.totalOrgStudents ?? 0} org students`;

  const stats: StatBlockItem[] = data
    ? [
        {
          label: 'Registered users',
          value: data.kpis.totalUsers ?? data.kpis.totalIndividualLearners,
          hint: registeredHint,
          href: ROUTES.ADMIN_USERS,
        },
        {
          label: 'Active learners, 30 days',
          value: data.kpis.activeLearners,
          hint: `${data.kpis.totalOrganizations} organizations`,
          href: ROUTES.ADMIN_ORGANIZATIONS,
        },
        {
          label: 'Running labs',
          value: pw?.activePods ?? 0,
          hint: `${pw?.pendingPods ?? 0} queued, ${pw?.errorPods ?? 0} failing`,
          tone: (pw?.errorPods ?? 0) > 0 ? 'danger' : 'neutral',
          href: ROUTES.ADMIN_LAB_INSTANCES,
        },
        {
          label: 'Monthly recurring revenue',
          value: obs
            ? obs.revenue.hasData
              ? formatMoney(obs.revenue.mrr, obs.revenue.currency)
              : 'None yet'
            : pending,
          hint: obs
            ? obs.revenue.hasData
              ? `${obs.revenue.activeSubscriptions} active subscriptions`
              : 'No paid subscriptions'
            : undefined,
          href: ROUTES.ADMIN_ANALYTICS,
        },
        {
          label: 'Server errors, 24 h',
          value: obs ? `${errorRatePct.toFixed(errorRatePct < 1 ? 2 : 1)}%` : pending,
          hint: obs
            ? `p95 ${Math.round(obs.requests.p95Ms)} ms, ${obs.requests.total.toLocaleString()} requests`
            : undefined,
          tone: errorRatePct >= 2 ? 'danger' : errorRatePct >= 0.5 ? 'warning' : 'neutral',
          href: ROUTES.ADMIN_ANALYTICS,
        },
        {
          label: 'Failed jobs, 24 h',
          value: obs ? obs.jobs.totals.failed : pending,
          hint: obs ? `${obs.jobs.totals.succeeded.toLocaleString()} succeeded` : undefined,
          tone: (obs?.jobs.totals.failed ?? 0) > 0 ? 'danger' : 'neutral',
          href: ROUTES.ADMIN_ANALYTICS,
        },
      ]
    : [];

  return (
    <NotionPage>
      <NotionTitle icon="dashboard" title="Platform dashboard" />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
      ) : null}

      {data ? (
        <>
          {(pw?.errorPods ?? 0) > 0 ? (
            <Callout
              icon="error"
              tone="danger"
              title={`${pw?.errorPods} lab environments are failing`}
              action={
                <Button variant="secondary" size="sm" href={ROUTES.ADMIN_LAB_INSTANCES}>
                  Open lab instances
                </Button>
              }
            />
          ) : null}
          {failedJobs.map((job) => (
            <Callout
              key={job.name}
              icon="warning"
              tone="warning"
              title={`${job.label} failed ${formatRelative(job.lastRunAt)}`}
            >
              {job.lastError ?? 'No error message was recorded.'}
            </Callout>
          ))}
          {errorRatePct >= 2 ? (
            <Callout
              icon="warning"
              tone="warning"
              title={`Server errors are at ${errorRatePct.toFixed(1)}%`}
            >
              See the slowest and failing routes in platform analytics.
            </Callout>
          ) : null}
          {host && (host.activeCpuLoadPercent >= 90 || host.memoryUsagePercent >= 90) ? (
            <Callout icon="warning" tone="warning" title="The host is near capacity">
              CPU {Math.round(host.activeCpuLoadPercent)}%, memory{' '}
              {Math.round(host.memoryUsagePercent)}%.
            </Callout>
          ) : null}

          <StatBlocks items={stats} />

          <ToggleBlock title="System health" icon="server">
            <SystemHealth
              host={hostTelemetry}
              pwnbox={data.kpis.pwnbox}
              cache={data.kpis.cacheTelemetry}
              db={data.kpis.dbTelemetry}
              request={data.kpis.requestTelemetry}
              session={data.kpis.sessionTelemetry}
              telemetry={data.kpis.telemetry}
            />
          </ToggleBlock>

          <ToggleBlock title="Background jobs" icon="sync" count={obs?.jobs.items.length}>
            <DatabaseView
              rows={obs?.jobs.items ?? []}
              rowKey={(job) => job.name}
              columns={jobColumns}
              loading={observability.isPending}
              error={observability.isError ? 'Job metrics are unavailable.' : null}
              onRetry={() => void observability.refetch()}
              emptyTitle="No jobs have reported yet"
            />
          </ToggleBlock>

          <ToggleBlock title="Learners" icon="users">
            <div className="grid min-w-0 gap-8 lg:grid-cols-2">
              <div className="min-w-0">
                <h3 className="mb-3 text-sm font-semibold text-card-foreground">
                  Learner progression funnel
                </h3>
                <FluidFunnelChart stages={data.kpis.funnel ?? []} />
              </div>
              <div className="min-w-0">
                <h3 className="mb-3 text-sm font-semibold text-card-foreground">
                  User role distribution (by primary role)
                </h3>
                <HatchedPieChart
                  data={(data.kpis.userSegmentation ?? []).map((u) => ({
                    label: u.segment,
                    value: u.count,
                    percentage: u.percentage,
                  }))}
                  headlineValue={data.kpis.totalUsers ?? 0}
                />
              </div>
            </div>
          </ToggleBlock>

          <ToggleBlock title="Activity" icon="chart">
            <div className="grid min-w-0 gap-8 xl:grid-cols-2">
              <ActivityLineChart
                data={lineChartData}
                height={250}
                days={trendDays}
                onDaysChange={setTrendDays}
              />
              <div className="min-w-0">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-card-foreground">
                    {trafficWindow === 'day' && '24-hour traffic curve (PKT)'}
                    {trafficWindow === '7d' && '7-day traffic trajectory (PKT)'}
                    {trafficWindow === 'month' && '30-day traffic trajectory (PKT)'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3">
                    <TabSwitcher
                      ariaLabel="Traffic horizon"
                      value={trafficWindow}
                      onChange={setTrafficWindow}
                      items={[
                        { id: 'day', label: 'Day', icon: 'clock' },
                        { id: '7d', label: 'Last 7 days', icon: 'calendar' },
                        { id: 'month', label: 'Month', icon: 'chart' },
                      ]}
                    />
                    {data.kpis.peakActivity?.peakHour ? (
                      <span className="text-xs text-muted">
                        Peak{' '}
                        <span className="font-semibold text-card-foreground">
                          {data.kpis.peakActivity.peakHour}
                        </span>
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="h-44 w-full min-w-0 overflow-hidden">
                  <PixelatedBarChart
                    data={trafficChartData}
                    height={170}
                    segments={trafficWindow === 'month' ? 14 : 10}
                    color="var(--color-accent-400)"
                  />
                </div>
              </div>
            </div>
          </ToggleBlock>

          <ToggleBlock title="Recent admin activity" icon="audit-logs">
            <div className="grid gap-3">
              <DataToolbar>
                <SearchInput
                  size="sm"
                  className="min-w-0 flex-1 basis-56"
                  label="Search by admin, action, or target ID"
                  value={auditSearch}
                  onValueChange={(next) => {
                    setAuditSearch(next);
                    setAuditPage(1);
                  }}
                />
                <Select
                  aria-label="Audit category"
                  size="sm"
                  inline
                  value={auditFilter}
                  onChange={(e) => {
                    setAuditFilter(e.target.value as AuditFilterCategory);
                    setAuditPage(1);
                  }}
                  options={[
                    { value: 'ALL', label: 'All actions' },
                    { value: 'USER', label: 'Users' },
                    { value: 'ORG', label: 'Organizations' },
                    { value: 'AUTH', label: 'Sign-in' },
                    { value: 'SETTING', label: 'Settings' },
                  ]}
                />
              </DataToolbar>
              <DatabaseView
                rows={paginatedLogs}
                rowKey={(l) => l.logId}
                columns={auditColumns}
                emptyTitle="No matching audit records"
              />
              <Pagination
                page={auditPage}
                pageSize={AUDIT_PAGE_SIZE}
                total={filteredAuditLogs.length}
                totalPages={totalAuditPages}
                onPageChange={setAuditPage}
              />
            </div>
          </ToggleBlock>
        </>
      ) : null}

      <Fab
        label="Platform actions"
        actions={[
          {
            id: 'org',
            label: 'New organization',
            icon: 'organization',
            href: `${ROUTES.ADMIN_ORGANIZATIONS}?create=true`,
          },
          { id: 'users', label: 'Manage users', icon: 'users', href: ROUTES.ADMIN_USERS },
          { id: 'billing', label: 'Billing', icon: 'card', href: ROUTES.ADMIN_BILLING },
          { id: 'plans', label: 'Plans', icon: 'layers', href: ROUTES.ADMIN_PLANS },
          { id: 'audit', label: 'Audit logs', icon: 'audit-logs', href: ROUTES.ADMIN_AUDIT_LOGS },
          {
            id: 'analytics',
            label: 'Platform analytics',
            icon: 'chart',
            href: ROUTES.ADMIN_ANALYTICS,
          },
          {
            id: 'settings',
            label: 'System settings',
            icon: 'settings',
            href: ROUTES.ADMIN_SETTINGS,
          },
        ]}
      />
    </NotionPage>
  );
}

export default AdminDashboardPage;
