import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  SearchInput,
  TabSwitcher,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useCountUp } from '@/shared/hooks';
import {
  ActivityLineChart,
  FluidFunnelChart,
  HatchedPieChart,
  PixelatedBarChart,
  PixelatedMiniSparkline,
  type ActivityTrendPoint,
  type PixelatedBarPoint,
} from '../analytics/components';
import { SystemTelemetryMonitor } from '../components/SystemTelemetryMonitor';
import { useActivityTrend } from '../analytics/hooks/useAnalytics';
import { useAdminDashboard } from '../hooks';
import { AdminDashboardSkeleton } from './AdminDashboardSkeleton';

function formatPktDate(value: string): string {
  try {
    const date = new Date(value);
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Karachi',
      hour12: true,
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${formatter.format(date)} PKT`;
  } catch {
    return value;
  }
}

type AuditFilterCategory = 'ALL' | 'USER' | 'ORG' | 'AUTH' | 'SETTING';

export function AdminDashboardPage() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useAdminDashboard({
    refetchInterval: 8000,
  });
  const [trendDays, setTrendDays] = useState<number>(14);
  const trend = useActivityTrend(trendDays);

  // Single-column audit trail state
  const [auditSearch, setAuditSearch] = useState('');
  const [auditFilter, setAuditFilter] = useState<AuditFilterCategory>('ALL');
  const [auditPage, setAuditPage] = useState(1);
  const AUDIT_PAGE_SIZE = 6;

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
      if (auditFilter === 'USER') return log.action.includes('USER') || log.targetType === 'user';
      if (auditFilter === 'ORG')
        return log.action.includes('ORG') || log.targetType === 'organization';
      if (auditFilter === 'AUTH')
        return log.action.includes('LOGIN') || log.action.includes('AUTH');
      if (auditFilter === 'SETTING') return log.action.includes('SETTING');
      return true;
    });
  }, [data, auditSearch, auditFilter]);

  const paginatedLogs = useMemo(() => {
    const start = (auditPage - 1) * AUDIT_PAGE_SIZE;
    return filteredAuditLogs.slice(start, start + AUDIT_PAGE_SIZE);
  }, [filteredAuditLogs, auditPage]);

  const totalAuditPages = Math.max(1, Math.ceil(filteredAuditLogs.length / AUDIT_PAGE_SIZE));

  // Sparklines come only from real series (backend sparklines, else the real peak-activity
  // distributions). With no data the card simply renders no sparkline.
  const userbaseLevels = useMemo(
    () =>
      data?.kpis?.sparklines?.userbase ??
      toSparklineLevels(data?.kpis?.peakActivity?.sevenDayDistribution?.map((p) => p.count)),
    [data],
  );
  const hostTelemetry = data?.kpis?.hostTelemetry;
  const podsLevels = useMemo(
    () =>
      data?.kpis?.sparklines?.pods ??
      toSparklineLevels(hostTelemetry?.sevenDayHistory?.map((p) => p.allocatedContainers ?? 0)),
    [data, hostTelemetry],
  );
  const computeLevels = useMemo(
    () =>
      data?.kpis?.sparklines?.compute ??
      toSparklineLevels(hostTelemetry?.history?.map((p) => p.memoryPercent)),
    [data, hostTelemetry],
  );
  const learnersLevels = useMemo(
    () =>
      data?.kpis?.sparklines?.learners ??
      toSparklineLevels(data?.kpis?.peakActivity?.hourlyDistribution?.map((h) => h.count)),
    [data],
  );

  if (isLoading) return <AdminDashboardSkeleton />;

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      <PageHeader
        title="Platform dashboard"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              iconName="plus"
              href={`${ROUTES.ADMIN_ORGANIZATIONS}?create=true`}
            >
              New organization
            </Button>
            <Button variant="secondary" size="sm" href={ROUTES.ADMIN_USERS}>
              User governance
            </Button>
            <Button variant="secondary" size="sm" href={ROUTES.ADMIN_AUDIT_LOGS}>
              Audit logs
            </Button>
            <Button variant="secondary" size="sm" href={ROUTES.ADMIN_ANALYTICS}>
              Platform analytics
            </Button>
            <Button variant="ghost" size="sm" href={ROUTES.ADMIN_SETTINGS}>
              System settings
            </Button>
          </div>
        }
      />

      {isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} retrying={isRefetching} />
      ) : null}

      {data ? (
        <>
          {/* Executive Vitals Strip with DB-Driven NothingOS Sparklines & Context Tooltips */}
          <div className="enter-stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-stretch w-full min-w-0 max-w-full">
            {/* Total Registered Userbase */}
            <NothingKpiCard
              label="Registered Userbase"
              value={data.kpis.totalUsers ?? data.kpis.totalIndividualLearners}
              subtext={`${data.kpis.totalIndividualLearners} individual • ${data.kpis.totalOrgStudents ?? 0} students`}
              href={ROUTES.ADMIN_USERS}
              sparklineLevels={userbaseLevels}
              tooltipContext="Total learner and administrator accounts registered across all tenants."
            />

            {/* Live Active Pods */}
            <NothingKpiCard
              label="Live lab environments"
              value={data.kpis.pwnbox?.activePods ?? 0}
              subtext={`${data.kpis.pwnbox?.pendingPods ?? 0} queued, ${data.kpis.pwnbox?.errorPods ?? 0} errors`}
              href={ROUTES.ADMIN_ANALYTICS}
              sparklineLevels={podsLevels}
              accentValue="Active"
              tooltipContext="Live lab environments currently running in the container orchestrator."
            />

            {/* Live Compute Allocation & Actual Consumption */}
            <NothingKpiCard
              label="Compute allocated and used"
              value={`${data.kpis.pwnbox?.totalActiveRamGb ?? 0} GB`}
              accentValue={`${data.kpis.pwnbox?.totalActiveCpuCores ?? 0} cores allocated`}
              secondaryMetric={{
                label: 'Consumed live',
                value:
                  (data.kpis.pwnbox?.consumedRamMb ?? 0) > 0 &&
                  (data.kpis.pwnbox?.consumedRamGb ?? 0) < 1
                    ? `${(data.kpis.pwnbox?.consumedRamMb ?? 0).toFixed(1)} MB (${(data.kpis.pwnbox?.consumedRamGb ?? 0).toFixed(2)} GB)`
                    : `${(data.kpis.pwnbox?.consumedRamGb ?? 0).toFixed(2)} GB`,
                subtext: `${(data.kpis.pwnbox?.consumedCpuCores ?? 0).toFixed(2)} cores (${(data.kpis.pwnbox?.consumedCpuPercent ?? 0).toFixed(1)}% CPU) used`,
              }}
              subtext={`${data.kpis.pwnbox?.activePods ?? 0} running pod(s), real-time Docker cgroup telemetry`}
              href={ROUTES.ADMIN_ANALYTICS}
              sparklineLevels={computeLevels}
              tooltipContext="Provisioned vs. actual real-time consumed RAM and CPU cores across all currently opened learner lab environments."
            />

            {/* Active Learners Past 30 Days */}
            <NothingKpiCard
              label="Active Learners (30d)"
              value={data.kpis.activeLearners}
              subtext={`${data.kpis.totalOrganizations} tenant organizations`}
              href={ROUTES.ADMIN_USERS}
              sparklineLevels={learnersLevels}
              tooltipContext="Unique individual learners who logged in or completed lessons in the past 30 days."
            />
          </div>

          {/* Full Host Server, Database, Cache, AI Mentor & Traffic Telemetry Monitor */}
          <SystemTelemetryMonitor
            host={data.kpis.hostTelemetry}
            pwnbox={data.kpis.pwnbox}
            cache={data.kpis.cacheTelemetry}
            db={data.kpis.dbTelemetry}
            ai={data.kpis.aiTelemetry}
            request={data.kpis.requestTelemetry}
            session={data.kpis.sessionTelemetry}
            telemetry={data.kpis.telemetry}
          />

          {/* Visual Centerpiece: Progression Funnel & Userbase Segmentation (Images 2 & 3) */}
          <div className="grid gap-6 lg:grid-cols-2 items-stretch w-full min-w-0 max-w-full">
            {/* Left: Fluid Progression Funnel */}
            <Card className="flex flex-col justify-between p-5 min-w-0 max-w-full overflow-hidden">
              <div>
                <h2 className="mb-4 text-sm font-semibold text-card-foreground">
                  Learner progression funnel
                </h2>
                <FluidFunnelChart stages={data.kpis.funnel ?? []} />
              </div>
            </Card>

            {/* Right: Hatched User Segmentation Pie Chart */}
            <Card className="flex flex-col justify-between p-5 min-w-0 max-w-full overflow-hidden">
              <div>
                <h2 className="mb-4 text-sm font-semibold text-card-foreground">
                  User role distribution
                </h2>
                <HatchedPieChart
                  data={(data.kpis.userSegmentation ?? []).map((u) => ({
                    label: u.segment,
                    value: u.count,
                    percentage: u.percentage,
                  }))}
                  headlineValue={data.kpis.totalUsers ?? 0}
                />
              </div>
            </Card>
          </div>

          {/* Main Dual-Column Operational Grid: Line Chart on Left, Audit Stream on Right */}
          <div className="grid gap-6 lg:grid-cols-2 items-stretch w-full min-w-0 max-w-full">
            {/* Left Column: Activity Trends (Multi-Series Line Chart + 24h PKT curve) */}
            <div className="flex flex-col gap-6 w-full min-w-0 max-w-full">
              {/* Daily Activity Multi-Series Line Chart with Visible Labeled Axes */}
              <Card className="flex flex-col justify-between p-5 min-w-0 max-w-full overflow-hidden">
                <ActivityLineChart
                  data={lineChartData}
                  height={250}
                  days={trendDays}
                  onDaysChange={setTrendDays}
                />
              </Card>

              {/* Traffic Density Curve in PKT (Day / 7D / Month) */}
              <Card className="flex flex-col justify-between p-5 min-w-0 max-w-full overflow-hidden">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="whitespace-nowrap text-sm font-semibold text-card-foreground">
                    {trafficWindow === 'day' && '24-hour traffic curve (PKT)'}
                    {trafficWindow === '7d' && '7-day traffic trajectory (PKT)'}
                    {trafficWindow === 'month' && '30-day traffic trajectory (PKT)'}
                  </h2>

                  <div className="flex flex-wrap items-center gap-1.5">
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

                    {data.kpis.peakActivity?.peakHour && (
                      <div className="flex shrink-0 items-center gap-1 whitespace-nowrap text-xs text-muted">
                        <span>Peak</span>
                        <span className="font-semibold text-card-foreground">
                          {data.kpis.peakActivity.peakHour}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="h-44 w-full min-w-0 max-w-full overflow-hidden">
                  <PixelatedBarChart
                    data={trafficChartData}
                    height={170}
                    segments={trafficWindow === 'month' ? 14 : 10}
                    color="var(--color-accent-400)"
                  />
                </div>
              </Card>
            </div>

            {/* Right Column: Single Column Administrative Audit Trail */}
            <Card className="flex flex-col justify-between p-5 h-full min-w-0 max-w-full overflow-hidden">
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-semibold text-card-foreground">
                      Administrative audit stream
                    </h2>
                  </div>
                  <Link
                    to={ROUTES.ADMIN_AUDIT_LOGS}
                    className="text-xs text-muted [transition:color_var(--motion-color)] hover:text-card-foreground"
                  >
                    View all &rarr;
                  </Link>
                </div>

                {/* Audit Search & Action Category Filters */}
                <div className="flex flex-col gap-2 pt-1">
                  <SearchInput
                    size="sm"
                    label="Search by admin, action, or target ID"
                    value={auditSearch}
                    onValueChange={(next) => {
                      setAuditSearch(next);
                      setAuditPage(1);
                    }}
                  />

                  <TabSwitcher<AuditFilterCategory>
                    ariaLabel="Audit category filter"
                    value={auditFilter}
                    onChange={(cat) => {
                      setAuditFilter(cat);
                      setAuditPage(1);
                    }}
                    items={[
                      { id: 'ALL', label: 'All', icon: 'list' },
                      { id: 'USER', label: 'Users', icon: 'users' },
                      { id: 'ORG', label: 'Orgs', icon: 'organization' },
                      { id: 'AUTH', label: 'Auth', icon: 'key' },
                      { id: 'SETTING', label: 'Settings', icon: 'settings' },
                    ]}
                  />
                </div>

                {/* Single Column Feed List */}
                <div className="mt-2">
                  {paginatedLogs.length === 0 ? (
                    <EmptyState icon="history" title="No matching audit records" className="h-64" />
                  ) : (
                    paginatedLogs.map((log) => (
                      <div
                        key={log.logId}
                        className="space-y-1 px-2 py-2.5 font-mono [transition:background-color_var(--motion-color)] hover:bg-surface-hover"
                      >
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="truncate font-semibold text-accent">{log.action}</span>
                          <span className="shrink-0 whitespace-nowrap text-xs text-muted">
                            {formatPktDate(log.createdAt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs text-muted">
                          <span className="truncate text-card-foreground">
                            {log.adminFullName ?? log.adminEmail}
                          </span>
                          <span className="shrink-0 whitespace-nowrap text-xs text-muted">
                            &rarr; {log.targetType ?? 'system'}
                            {log.targetId ? ` #${log.targetId}` : ''}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Single Column Pagination Controls */}
              {totalAuditPages > 1 && (
                <div className="flex items-center justify-between pt-3 font-mono text-xs text-muted">
                  <span>
                    Page {auditPage} of {totalAuditPages}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={auditPage <= 1}
                      onClick={() => setAuditPage((p) => p - 1)}
                    >
                      Prev
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={auditPage >= totalAuditPages}
                      onClick={() => setAuditPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}

/** Last 5 points of a real series scaled to 1-5 bar levels; undefined when fewer than 5 points. */
function toSparklineLevels(series: number[] | undefined): number[] | undefined {
  if (!series || series.length < 5) return undefined;
  const slice = series.slice(-5);
  const min = Math.min(...slice);
  const range = Math.max(...slice) - min || 1;
  return slice.map((val) => Math.min(5, Math.max(1, Math.round(((val - min) / range) * 4) + 1)));
}

function NothingKpiCard({
  label,
  value,
  subtext,
  href,
  sparklineLevels,
  accentValue,
  secondaryMetric,
  tooltipContext,
}: {
  label: string;
  value: string | number;
  subtext: string;
  href: string;
  sparklineLevels?: number[];
  accentValue?: string;
  secondaryMetric?: { label: string; value: string; subtext: string };
  tooltipContext?: string;
}) {
  const counted = useCountUp(typeof value === 'number' ? value : null);
  const displayValue = typeof value === 'number' ? (counted ?? value).toLocaleString() : value;

  return (
    <Link
      to={href}
      className="group block h-full rounded-md focus-visible:[box-shadow:var(--focus-ring)]"
    >
      <Card interactive className="flex h-full flex-col justify-between p-4">
        <div className="flex items-start justify-between">
          <p
            className="text-xs text-muted [transition:color_var(--motion-color)] group-hover:text-card-foreground"
            title={tooltipContext}
          >
            {label}
          </p>
          {sparklineLevels && <PixelatedMiniSparkline levels={sparklineLevels} />}
        </div>

        {secondaryMetric ? (
          <div className="my-2 grid grid-cols-2 items-baseline gap-3">
            <div className="min-w-0">
              <p className="font-mono text-2xl font-bold leading-tight tracking-tight text-card-foreground [transition:color_var(--motion-color)] group-hover:text-accent">
                {displayValue}
              </p>
              {accentValue && (
                <p className="mt-0.5 font-mono text-xs font-semibold text-muted">{accentValue}</p>
              )}
            </div>
            <div className="min-w-0 pl-3">
              <p className="text-xs text-muted">{secondaryMetric.label}</p>
              <p className="font-mono text-sm font-bold leading-snug tracking-tight text-card-foreground">
                {secondaryMetric.value}
              </p>
              <p className="font-mono text-xs leading-snug text-muted">{secondaryMetric.subtext}</p>
            </div>
          </div>
        ) : (
          <div className="my-2">
            <p className="font-mono text-2xl font-bold tracking-tight text-card-foreground [transition:color_var(--motion-color)] group-hover:text-accent">
              {displayValue}
              {accentValue && (
                <span className="ml-2 font-mono text-xs text-accent">{accentValue}</span>
              )}
            </p>
          </div>
        )}

        <p className="pt-1.5 text-xs leading-snug text-muted [transition:color_var(--motion-color)] group-hover:text-card-foreground">
          {subtext}
        </p>
      </Card>
    </Link>
  );
}

export default AdminDashboardPage;
