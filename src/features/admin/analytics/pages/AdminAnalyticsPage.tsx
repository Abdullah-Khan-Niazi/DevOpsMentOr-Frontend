import { formatDateTime } from '@/shared/utils';
import '../styles/analytics-admin.css';
import { useMemo, useState } from 'react';
import {
  Callout,
  DatabaseView,
  EmptyState,
  ErrorState,
  NotionPage,
  NotionTitle,
  Pagination,
  PropertyList,
  StatBlocks,
  TabSwitcher,
  ToggleBlock,
  type DatabaseColumn,
  type StatBlockItem,
} from '@/shared/components';
import {
  ActivityLineChart,
  ContributionHeatmap,
  FluidFunnelChart,
  HatchedPieChart,
  PixelatedBarChart,
  RegionalMap,
  type ActivityTrendPoint,
  type PixelatedBarPoint,
} from '../components';
import { SystemTelemetryMonitor } from '../../components/SystemTelemetryMonitor';
import { useAdminDashboard } from '../../hooks';
import { AdminAnalyticsSkeleton } from './AdminAnalyticsSkeleton';
import {
  useActivityTrend,
  useAnalyticsOverview,
  useDetailedAnalytics,
  useObservability,
} from '../hooks/useAnalytics';
import type {
  JobFailure,
  JobMetric,
  ObservabilityDto,
  ObservabilityRange,
  QueryMetric,
  RouteMetric,
} from '../types';

const TREND_RANGES = [7, 14, 30, 90] as const;
const RANGE_TABS = [
  { id: '24h' as const, label: '24 hours', icon: 'clock' as const },
  { id: '7d' as const, label: '7 days', icon: 'calendar' as const },
  { id: '30d' as const, label: '30 days', icon: 'chart' as const },
];
const SLOW_PAGE_SIZE = 8;

const ms = (value: number) =>
  value >= 1000 ? `${(value / 1000).toFixed(2)} s` : `${Math.round(value)} ms`;
const pct = (value: number) => `${(value * 100).toFixed(value * 100 < 1 ? 2 : 1)}%`;
const num = (value: number) => value.toLocaleString();

function formatWhen(value: string | null): string {
  return formatDateTime(value, 'Never');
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

/** Bucket label for charts: hour of day for hourly ranges, month/day otherwise. */
function bucketLabel(iso: string, bucket: ObservabilityDto['bucket']): string {
  const date = new Date(iso);
  return bucket === 'hour'
    ? date.toLocaleTimeString(undefined, { hour: 'numeric' })
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const routeColumns: DatabaseColumn<RouteMetric>[] = [
  {
    id: 'route',
    header: 'Route',
    render: (r) => (
      <span className="font-mono text-xs [overflow-wrap:anywhere]">
        <span className="text-muted">{r.method}</span> {r.route}
      </span>
    ),
  },
  {
    id: 'count',
    header: 'Requests',
    alignEnd: true,
    sortValue: (r) => r.count,
    render: (r) => num(r.count),
  },
  {
    id: 'errors',
    header: 'Errors',
    alignEnd: true,
    hideBelow: 'md',
    sortValue: (r) => r.errors,
    render: (r) => num(r.errors),
  },
  {
    id: 'avg',
    header: 'Average',
    alignEnd: true,
    hideBelow: 'lg',
    sortValue: (r) => r.avgMs,
    render: (r) => ms(r.avgMs),
  },
  {
    id: 'p95',
    header: 'p95',
    alignEnd: true,
    sortValue: (r) => r.p95Ms,
    render: (r) => ms(r.p95Ms),
  },
];

const queryColumns: DatabaseColumn<QueryMetric>[] = [
  {
    id: 'sql',
    header: 'Query',
    render: (q) => (
      <code className="line-clamp-2 break-all font-mono text-xs" title={q.fingerprint}>
        {q.fingerprint}
      </code>
    ),
  },
  {
    id: 'count',
    header: 'Runs',
    alignEnd: true,
    sortValue: (q) => q.count,
    render: (q) => num(q.count),
  },
  {
    id: 'avg',
    header: 'Average',
    alignEnd: true,
    hideBelow: 'md',
    sortValue: (q) => q.avgMs,
    render: (q) => ms(q.avgMs),
  },
  {
    id: 'max',
    header: 'Max',
    alignEnd: true,
    hideBelow: 'lg',
    sortValue: (q) => q.maxMs,
    render: (q) => ms(q.maxMs),
  },
  {
    id: 'total',
    header: 'Total time',
    alignEnd: true,
    sortValue: (q) => q.totalMs,
    render: (q) => ms(q.totalMs),
  },
];

const slowColumns: DatabaseColumn<ObservabilityDto['database']['slowQueries'][number]>[] = [
  {
    id: 'sql',
    header: 'Query',
    render: (q) => (
      <code className="line-clamp-2 break-all font-mono text-xs" title={q.fingerprint}>
        {q.fingerprint}
      </code>
    ),
  },
  { id: 'duration', header: 'Duration', alignEnd: true, render: (q) => ms(q.durationMs) },
  { id: 'at', header: 'When', alignEnd: true, hideBelow: 'md', render: (q) => formatWhen(q.at) },
];

const JOB_TONE: Record<JobMetric['lastStatus'], string> = {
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
      <span className={JOB_TONE[j.lastStatus]}>
        {j.lastStatus === 'never' ? 'Not run yet' : `${j.lastStatus}, ${formatWhen(j.lastRunAt)}`}
      </span>
    ),
  },
  {
    id: 'duration',
    header: 'Duration',
    alignEnd: true,
    hideBelow: 'md',
    render: (j) => (j.lastDurationMs === null ? '-' : ms(j.lastDurationMs)),
  },
  {
    id: 'ok',
    header: 'Succeeded',
    alignEnd: true,
    hideBelow: 'lg',
    render: (j) => num(j.succeeded),
  },
  {
    id: 'failed',
    header: 'Failed',
    alignEnd: true,
    render: (j) => <span className={j.failed > 0 ? 'text-error' : undefined}>{num(j.failed)}</span>,
  },
  {
    id: 'every',
    header: 'Every',
    alignEnd: true,
    hideBelow: 'xl',
    render: (j) => `${Math.round(j.intervalSeconds / 60)} min`,
  },
  {
    id: 'next',
    header: 'Next run',
    alignEnd: true,
    hideBelow: 'lg',
    render: (j) => formatWhen(j.nextRunAt),
  },
];

const failureColumns: DatabaseColumn<JobFailure>[] = [
  { id: 'job', header: 'Job', render: (f) => <span className="font-medium">{f.label}</span> },
  {
    id: 'error',
    header: 'Error',
    render: (f) => (
      <span className="line-clamp-2 break-all font-mono text-xs text-error">{f.error}</span>
    ),
  },
  { id: 'at', header: 'When', alignEnd: true, hideBelow: 'md', render: (f) => formatWhen(f.at) },
];

const pageColumns: DatabaseColumn<ObservabilityDto['pageViews']['topPages'][number]>[] = [
  {
    id: 'path',
    header: 'Page',
    render: (p) => <span className="font-mono text-xs">{p.path}</span>,
  },
  {
    id: 'views',
    header: 'Views',
    alignEnd: true,
    sortValue: (p) => p.views,
    render: (p) => num(p.views),
  },
  {
    id: 'visitors',
    header: 'Visitors',
    alignEnd: true,
    sortValue: (p) => p.visitors,
    render: (p) => num(p.visitors),
  },
];

const planColumns: DatabaseColumn<ObservabilityDto['revenue']['byPlan'][number]>[] = [
  {
    id: 'plan',
    header: 'Plan',
    render: (p) => <span className="font-medium capitalize">{p.plan}</span>,
  },
  { id: 'subs', header: 'Subscriptions', alignEnd: true, render: (p) => num(p.subscriptions) },
  { id: 'mrr', header: 'MRR', alignEnd: true, render: (p) => num(Math.round(p.mrr)) },
];

function ChartBlock({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="m-0 text-sm font-semibold text-card-foreground">{title}</h3>
        {aside ? <span className="text-xs text-muted tabular-nums">{aside}</span> : null}
      </div>
      {children}
    </div>
  );
}

/**
 * Platform analytics in the Notion layout: one header row with the range switch, an overview
 * row, then toggle sections for traffic, database, jobs, product usage, revenue, growth and
 * infrastructure. The dashboard keeps the at-a-glance view; the detail lives here.
 */
export function AdminAnalyticsPage() {
  const [range, setRange] = useState<ObservabilityRange>('24h');
  const [days, setDays] = useState<number>(14);
  const [slowPage, setSlowPage] = useState(1);
  const [trafficWindow, setTrafficWindow] = useState<'day' | '7d' | 'month'>('day');

  const observability = useObservability(range);
  const obs = observability.data;
  const { data: dashboardData } = useAdminDashboard({ refetchInterval: 15_000 });
  const overview = useAnalyticsOverview();
  const trend = useActivityTrend(days);
  const detailed = useDetailedAnalytics();

  const lineChartData: ActivityTrendPoint[] = useMemo(
    () =>
      (trend.data?.data ?? []).map((item) => ({
        date: item.date.slice(5, 10),
        activeUsers: item.activeUsers,
        newSignups: item.newSignups,
        courseCompletions: item.courseCompletions,
      })),
    [trend.data],
  );

  const trafficChartData: PixelatedBarPoint[] = useMemo(() => {
    const peak = dashboardData?.kpis.peakActivity;
    if (!peak) return [];
    const source =
      trafficWindow === '7d' && peak.sevenDayDistribution
        ? peak.sevenDayDistribution
        : trafficWindow === 'month' && peak.thirtyDayDistribution
          ? peak.thirtyDayDistribution
          : peak.hourlyDistribution;
    return (source ?? []).map((point) => ({ label: point.label, value: point.count }));
  }, [dashboardData, trafficWindow]);

  const series = useMemo(() => {
    if (!obs) return null;
    const label = (iso: string) => bucketLabel(iso, obs.bucket);
    return {
      requests: obs.requests.series.map((p) => ({ label: label(p.bucket), value: p.count })),
      errors: obs.requests.series.map((p) => ({ label: label(p.bucket), value: p.errors })),
      queries: obs.database.series.map((p) => ({ label: label(p.bucket), value: p.count })),
      views: obs.pageViews.series.map((p) => ({ label: label(p.bucket), value: p.views })),
      revenue: obs.revenue.series.map((p) => ({ label: label(p.bucket), value: p.amount })),
    };
  }, [obs]);

  if (overview.isLoading && observability.isPending) return <AdminAnalyticsSkeleton />;

  const rangeLabel = RANGE_TABS.find((tab) => tab.id === range)?.label ?? range;
  const segments = obs?.bucket === 'hour' ? 12 : 14;
  const slowQueries = obs?.database.slowQueries ?? [];
  const slowTotalPages = Math.max(1, Math.ceil(slowQueries.length / SLOW_PAGE_SIZE));
  const slowRows = slowQueries.slice((slowPage - 1) * SLOW_PAGE_SIZE, slowPage * SLOW_PAGE_SIZE);

  const stats: StatBlockItem[] = obs
    ? [
        {
          label: 'API requests',
          value: obs.requests.total,
          hint: `${obs.requests.requestsPerMinute.toFixed(1)} per minute`,
        },
        {
          label: 'Server errors',
          value: pct(obs.requests.errorRate),
          hint: `${pct(obs.requests.clientErrorRate)} client errors`,
          tone:
            obs.requests.errorRate >= 0.02
              ? 'danger'
              : obs.requests.errorRate >= 0.005
                ? 'warning'
                : 'neutral',
        },
        {
          label: 'Latency p95',
          value: ms(obs.requests.p95Ms),
          hint: `p50 ${ms(obs.requests.p50Ms)}, p99 ${ms(obs.requests.p99Ms)}`,
        },
        {
          label: 'Database queries',
          value: obs.database.totalQueries,
          hint: `${ms(obs.database.avgMs)} average, ${obs.database.slowCount} slow`,
        },
        {
          label: 'Page views',
          value: obs.pageViews.total,
          hint: `${num(obs.pageViews.uniqueVisitors)} unique visitors`,
        },
        {
          label: 'Failed jobs',
          value: obs.jobs.totals.failed,
          hint: `${num(obs.jobs.totals.succeeded)} succeeded`,
          tone: obs.jobs.totals.failed > 0 ? 'danger' : 'neutral',
        },
        {
          label: 'Revenue',
          value: obs.revenue.hasData
            ? formatMoney(obs.revenue.totalInRange, obs.revenue.currency)
            : 'None yet',
          hint: obs.revenue.hasData
            ? `MRR ${formatMoney(obs.revenue.mrr, obs.revenue.currency)}`
            : 'No paid orders',
        },
      ]
    : [];

  const engagement: StatBlockItem[] = overview.data
    ? [
        { label: 'Active users, 7 days', value: overview.data.activeUsers7d ?? 0 },
        { label: 'New signups, 30 days', value: overview.data.newSignups30d ?? 0 },
        { label: 'Certifications, 30 days', value: overview.data.courseCompletions30d ?? 0 },
        { label: 'Points awarded, 7 days', value: overview.data.pointsAwarded7d ?? 0 },
        {
          label: 'Pending moderation',
          value: overview.data.pendingReports ?? 0,
          tone: (overview.data.pendingReports ?? 0) > 0 ? 'warning' : 'neutral',
        },
        { label: 'Reviews, 7 days', value: overview.data.newReviews7d ?? 0 },
      ]
    : [];

  const pwnbox = detailed.data?.pwnbox;

  return (
    <NotionPage>
      <NotionTitle
        icon="chart"
        title="Platform analytics"
        actions={
          <TabSwitcher<ObservabilityRange>
            ariaLabel="Time range"
            size="sm"
            value={range}
            onChange={(next) => {
              setRange(next);
              setSlowPage(1);
            }}
            items={RANGE_TABS}
          />
        }
      />

      {observability.isError ? (
        <ErrorState
          title="Could not load request, query and job metrics"
          error={observability.error}
          onRetry={() => void observability.refetch()}
          retrying={observability.isRefetching}
        />
      ) : (
        <StatBlocks items={stats} loading={observability.isPending} />
      )}

      {obs && series ? (
        <>
          <ToggleBlock title="Traffic and API" icon="globe">
            <div className="grid min-w-0 gap-8">
              <div className="grid min-w-0 gap-8 xl:grid-cols-2">
                <ChartBlock
                  title={`Requests, ${rangeLabel}`}
                  aside={`${num(obs.requests.total)} total`}
                >
                  <PixelatedBarChart
                    data={series.requests}
                    height={170}
                    segments={segments}
                    color="var(--color-accent-400)"
                  />
                </ChartBlock>
                <ChartBlock title="Server errors" aside={pct(obs.requests.errorRate)}>
                  <PixelatedBarChart
                    data={series.errors}
                    height={170}
                    segments={segments}
                    color="var(--color-error)"
                  />
                </ChartBlock>
              </div>
              <PropertyList
                className="md:grid md:grid-cols-2 md:gap-x-10"
                items={obs.requests.statusBreakdown.map((s) => ({
                  label: `${s.status} responses`,
                  value: `${num(s.count)} (${obs.requests.total > 0 ? ((s.count / obs.requests.total) * 100).toFixed(1) : '0'}%)`,
                }))}
              />
              <div className="grid min-w-0 gap-8 2xl:grid-cols-2">
                <DatabaseView
                  title="Most requested routes"
                  icon="trending"
                  rows={obs.requests.topRoutes}
                  rowKey={(r) => `${r.method} ${r.route}`}
                  columns={routeColumns}
                  emptyTitle="No requests recorded in this range"
                />
                <DatabaseView
                  title="Slowest routes"
                  icon="timer"
                  rows={obs.requests.slowestRoutes}
                  rowKey={(r) => `${r.method} ${r.route}`}
                  columns={routeColumns}
                  emptyTitle="Not enough traffic to rank routes"
                />
              </div>
            </div>
          </ToggleBlock>

          <ToggleBlock title="Database" icon="server">
            <div className="grid min-w-0 gap-8">
              <div className="grid min-w-0 gap-8 xl:grid-cols-2">
                <ChartBlock
                  title={`Queries, ${rangeLabel}`}
                  aside={`${ms(obs.database.avgMs)} average, p95 ${ms(obs.database.p95Ms)}`}
                >
                  <PixelatedBarChart
                    data={series.queries}
                    height={170}
                    segments={segments}
                    color="var(--color-accent-400)"
                  />
                </ChartBlock>
                <PropertyList
                  items={[
                    { label: 'Queries', value: num(obs.database.totalQueries) },
                    { label: 'Average time', value: ms(obs.database.avgMs) },
                    { label: 'p95 time', value: ms(obs.database.p95Ms) },
                    {
                      label: `Slow (over ${obs.database.slowThresholdMs} ms)`,
                      value: num(obs.database.slowCount),
                    },
                    ...(dashboardData?.kpis.dbTelemetry
                      ? [
                          {
                            label: 'Open connections',
                            value: num(dashboardData.kpis.dbTelemetry.activeConnections),
                          },
                          {
                            label: 'Storage',
                            value: `${dashboardData.kpis.dbTelemetry.storageSizeHuman} (${dashboardData.kpis.dbTelemetry.indexSizeHuman} indexes)`,
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
              <DatabaseView
                title="Most frequent queries"
                icon="list"
                rows={obs.database.topQueries}
                rowKey={(q) => q.fingerprint}
                columns={queryColumns}
                emptyTitle="No queries recorded in this range"
              />
              <DatabaseView
                title="Heaviest queries (total time)"
                icon="hourglass"
                rows={obs.database.heaviestQueries}
                rowKey={(q) => q.fingerprint}
                columns={queryColumns}
                emptyTitle="No queries recorded in this range"
              />
              <div className="grid gap-1">
                <DatabaseView
                  title="Slow query log"
                  icon="warning"
                  rows={slowRows}
                  rowKey={(q) => `${q.at}-${q.fingerprint}`}
                  columns={slowColumns}
                  emptyTitle={`No query took longer than ${obs.database.slowThresholdMs} ms`}
                />
                <Pagination
                  page={slowPage}
                  pageSize={SLOW_PAGE_SIZE}
                  total={slowQueries.length}
                  totalPages={slowTotalPages}
                  onPageChange={setSlowPage}
                />
              </div>
            </div>
          </ToggleBlock>

          <ToggleBlock title="Background jobs" icon="sync" count={obs.jobs.items.length}>
            <div className="grid min-w-0 gap-8">
              <DatabaseView
                title="Scheduled jobs"
                icon="timer"
                rows={obs.jobs.items}
                rowKey={(j) => j.name}
                columns={jobColumns}
                emptyTitle="No jobs have reported yet"
              />
              <DatabaseView
                title="Recent failures"
                icon="error"
                rows={obs.jobs.recentFailures}
                rowKey={(f) => `${f.name}-${f.at}`}
                columns={failureColumns}
                emptyTitle="No failed runs"
              />
            </div>
          </ToggleBlock>

          <ToggleBlock title="Product usage" icon="visibility">
            <div className="grid min-w-0 gap-8 xl:grid-cols-2">
              <ChartBlock
                title={`Page views, ${rangeLabel}`}
                aside={`${num(obs.pageViews.uniqueVisitors)} unique visitors`}
              >
                <PixelatedBarChart
                  data={series.views}
                  height={170}
                  segments={segments}
                  color="var(--color-accent-400)"
                />
              </ChartBlock>
              <DatabaseView
                title="Most viewed pages"
                icon="trending"
                rows={obs.pageViews.topPages}
                rowKey={(p) => p.path}
                columns={pageColumns}
                emptyTitle="No page views recorded in this range"
              />
            </div>
          </ToggleBlock>

          <ToggleBlock title="Revenue" icon="payments">
            {obs.revenue.hasData ? (
              <div className="grid min-w-0 gap-8">
                <PropertyList
                  className="md:grid md:grid-cols-2 md:gap-x-10"
                  items={[
                    {
                      label: 'Revenue in range',
                      value: formatMoney(obs.revenue.totalInRange, obs.revenue.currency),
                    },
                    {
                      label: 'Monthly recurring',
                      value: formatMoney(obs.revenue.mrr, obs.revenue.currency),
                    },
                    { label: 'Active subscriptions', value: num(obs.revenue.activeSubscriptions) },
                    { label: 'New subscriptions', value: num(obs.revenue.newSubscriptions) },
                    { label: 'Churned', value: num(obs.revenue.churnedSubscriptions) },
                    { label: 'Failed payments', value: num(obs.revenue.failedPayments) },
                    { label: 'Refunds', value: num(obs.revenue.refunds) },
                  ]}
                />
                <div className="grid min-w-0 gap-8 xl:grid-cols-2">
                  <ChartBlock title={`Paid revenue, ${rangeLabel}`} aside={obs.revenue.currency}>
                    <PixelatedBarChart
                      data={series.revenue}
                      height={170}
                      segments={segments}
                      color="var(--color-success)"
                    />
                  </ChartBlock>
                  <DatabaseView
                    title="By plan"
                    icon="layers"
                    rows={obs.revenue.byPlan}
                    rowKey={(p) => p.plan}
                    columns={planColumns}
                    emptyTitle="No active plans"
                  />
                </div>
              </div>
            ) : (
              <Callout icon="payments" title="No revenue yet">
                Paid orders and subscriptions appear here as soon as the first checkout completes.
              </Callout>
            )}
          </ToggleBlock>
        </>
      ) : null}

      <ToggleBlock title="Growth and engagement" icon="users">
        <div className="grid min-w-0 gap-8">
          <StatBlocks items={engagement} loading={overview.isLoading} />
          <ActivityLineChart
            data={lineChartData}
            height={280}
            days={days}
            ranges={TREND_RANGES}
            onDaysChange={setDays}
          />
          <ChartBlock title="Interaction and growth heatmap">
            <ContributionHeatmap
              data={detailed.data?.heatmap ?? []}
              heatmaps={detailed.data?.heatmaps}
              weeksCount={53}
            />
          </ChartBlock>
          <div className="grid min-w-0 gap-8 lg:grid-cols-2">
            <ChartBlock title="Learner progression funnel">
              <FluidFunnelChart stages={detailed.data?.funnel ?? []} />
            </ChartBlock>
            <ChartBlock title="Subscription tiers">
              {(detailed.data?.subscriptionBreakdown ?? []).length === 0 ? (
                <EmptyState title="No active paid subscriptions yet" icon="card" />
              ) : (
                <HatchedPieChart
                  data={(detailed.data?.subscriptionBreakdown ?? []).map((sub) => ({
                    label: `${sub.planType.charAt(0).toUpperCase() + sub.planType.slice(1)} plan`,
                    value: sub.count,
                  }))}
                  headlineValue={overview.data?.activeSubscriptions ?? 0}
                />
              )}
            </ChartBlock>
          </div>
          <ChartBlock title="Where learners are">
            <RegionalMap countries={detailed.data?.countries ?? []} />
          </ChartBlock>
          <ChartBlock
            title={
              trafficWindow === 'day'
                ? 'Activity by hour (PKT)'
                : trafficWindow === '7d'
                  ? 'Activity, last 7 days (PKT)'
                  : 'Activity, last 30 days (PKT)'
            }
            aside={
              dashboardData?.kpis.peakActivity?.peakHour
                ? `Peak ${dashboardData.kpis.peakActivity.peakHour}`
                : undefined
            }
          >
            <TabSwitcher
              ariaLabel="Activity horizon"
              size="sm"
              value={trafficWindow}
              onChange={setTrafficWindow}
              items={[
                { id: 'day', label: 'Day', icon: 'clock' },
                { id: '7d', label: '7 days', icon: 'calendar' },
                { id: 'month', label: 'Month', icon: 'chart' },
              ]}
            />
            <PixelatedBarChart
              data={trafficChartData}
              height={180}
              segments={trafficWindow === 'month' ? 14 : 12}
              color="var(--color-accent-400)"
            />
          </ChartBlock>
        </div>
      </ToggleBlock>

      <ToggleBlock title="Infrastructure" icon="container" defaultOpen={false}>
        <div className="grid min-w-0 gap-8">
          {pwnbox ? (
            <PropertyList
              className="md:grid md:grid-cols-2 md:gap-x-10"
              items={[
                {
                  label: 'Active lab pods',
                  value: `${num(pwnbox.activeInstances)} (${num(pwnbox.pendingInstances)} queued)`,
                },
                {
                  label: 'Compute allocated',
                  value: `${pwnbox.totalCpuCores} cores, ${pwnbox.totalRamGb} GB`,
                },
                {
                  label: 'Average session',
                  value:
                    pwnbox.avgDurationMinutes > 0
                      ? `${Math.round(pwnbox.avgDurationMinutes)} min`
                      : 'No sessions yet',
                },
                {
                  label: 'Terminated',
                  value: `${num(pwnbox.terminatedInstances)} (${num(pwnbox.errorInstances)} errors)`,
                },
              ]}
            />
          ) : null}
          <SystemTelemetryMonitor
            host={dashboardData?.kpis.hostTelemetry}
            pwnbox={dashboardData?.kpis.pwnbox}
            cache={dashboardData?.kpis.cacheTelemetry}
            db={dashboardData?.kpis.dbTelemetry}
            ai={dashboardData?.kpis.aiTelemetry}
            request={dashboardData?.kpis.requestTelemetry}
            session={detailed.data?.sessionStats ?? dashboardData?.kpis.sessionTelemetry}
            telemetry={dashboardData?.kpis.telemetry}
            peakHour={dashboardData?.kpis.peakActivity?.peakHour}
          />
        </div>
      </ToggleBlock>
    </NotionPage>
  );
}

export default AdminAnalyticsPage;
