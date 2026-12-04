import { useState, useMemo } from 'react';
import {
  Button,
  Callout,
  DatabaseView,
  ErrorState,
  NotionPage,
  NotionTitle,
  SearchInput,
  StatBlocks,
  TabSwitcher,
  ToggleBlock,
  type DatabaseColumn,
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

type AuditRow = NonNullable<
  ReturnType<typeof useAdminDashboard>['data']
>['recentAuditLogs'][number];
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

  const hostTelemetry = data?.kpis?.hostTelemetry;

  if (isLoading) return <AdminDashboardSkeleton />;

  const pw = data?.kpis.pwnbox;
  const auditColumns: DatabaseColumn<AuditRow>[] = [
    { id: 'action', header: 'Action', render: (l) => l.action },
    { id: 'admin', header: 'Admin', render: (l) => l.adminFullName ?? l.adminEmail },
    {
      id: 'target',
      header: 'Target',
      render: (l) => `${l.targetType ?? 'system'}${l.targetId ? ` #${l.targetId}` : ''}`,
    },
    { id: 'time', header: 'When', alignEnd: true, render: (l) => formatPktDate(l.createdAt) },
  ];

  return (
    <NotionPage>
      <NotionTitle
        icon="dashboard"
        title="Platform dashboard"
        description="Users, lab capacity and admin activity across every organization."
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
          <StatBlocks
            items={[
              {
                label: `Registered users (${data.kpis.totalIndividualLearners} individual, ${data.kpis.totalOrgStudents ?? 0} org students)`,
                value: (data.kpis.totalUsers ?? data.kpis.totalIndividualLearners).toLocaleString(),
              },
              {
                label: `Live lab environments (${pw?.pendingPods ?? 0} queued, ${pw?.errorPods ?? 0} errors)`,
                value: (pw?.activePods ?? 0).toLocaleString(),
              },
              {
                label: `Compute allocated, ${pw?.totalActiveCpuCores ?? 0} cores (${(pw?.consumedRamGb ?? 0).toFixed(2)} GB used)`,
                value: `${pw?.totalActiveRamGb ?? 0} GB`,
              },
              {
                label: `Active learners, 30 days (${data.kpis.totalOrganizations} organizations)`,
                value: data.kpis.activeLearners.toLocaleString(),
              },
            ]}
          />

          {(pw?.errorPods ?? 0) > 0 ? (
            <Callout icon="warning" tone="warning" title="Lab environments are failing">
              {pw?.errorPods} pods are in an error state. Check platform analytics.
            </Callout>
          ) : null}

          <ToggleBlock title="System health" icon="server">
            <SystemTelemetryMonitor
              host={hostTelemetry}
              pwnbox={data.kpis.pwnbox}
              cache={data.kpis.cacheTelemetry}
              db={data.kpis.dbTelemetry}
              ai={data.kpis.aiTelemetry}
              request={data.kpis.requestTelemetry}
              session={data.kpis.sessionTelemetry}
              telemetry={data.kpis.telemetry}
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
                  User role distribution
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
            <div className="grid min-w-0 gap-8">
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

          <ToggleBlock title="Administrative audit stream" icon="audit-logs">
            <div className="grid gap-3">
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
              <DatabaseView
                title="Recent actions"
                icon="history"
                rows={paginatedLogs}
                rowKey={(l) => l.logId}
                columns={auditColumns}
                emptyTitle="No matching audit records"
              />
              {totalAuditPages > 1 ? (
                <div className="flex items-center justify-between text-xs text-muted">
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
              ) : null}
            </div>
          </ToggleBlock>
        </>
      ) : null}
    </NotionPage>
  );
}

export default AdminDashboardPage;
