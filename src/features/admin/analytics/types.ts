/** F8 §05 analytics contracts (OPS-41/42, SCR-F8-16). */

export interface AnalyticsOverviewDto {
  activeUsers7d: number;
  newSignups30d: number;
  courseCompletions30d: number;
  pointsAwarded7d: number;
  activeSubscriptions: number;
  notificationsSent7d: number;
  pendingReports: number;
  newReviews7d: number;
}

export interface ActivityPointDto {
  date: string;
  activeUsers: number;
  newSignups: number;
  courseCompletions: number;
  pointsAwarded: number;
}

export interface ActivityTrendDto {
  days: number;
  data: ActivityPointDto[];
}

export interface FunnelStageDto {
  stage: string;
  count: number;
  percentage: number;
}

export interface CountryDistributionDto {
  countryCode: string;
  countryName: string;
  userCount: number;
}

export interface SubscriptionBreakdownDto {
  planType: string;
  count: number;
}

export interface ActivityHeatmapDayDto {
  date: string;
  count: number;
  level: number;
}

export interface PwnboxAnalyticsDto {
  totalInstances: number;
  activeInstances: number;
  pendingInstances: number;
  errorInstances: number;
  terminatedInstances: number;
  totalRamGb: number;
  totalCpuCores: number;
  consumedRamMb?: number;
  consumedRamGb?: number;
  consumedCpuCores?: number;
  consumedCpuPercent?: number;
  avgDurationMinutes: number;
}

export interface UserSessionAnalyticsDto {
  currentlyActiveUsers: number;
  activeSessions: number;
  avgStayDurationMinutes: number;
  minStayDurationMinutes: number;
  maxStayDurationMinutes: number;
}

export interface MultiMetricHeatmapsDto {
  activity: ActivityHeatmapDayDto[];
  logins: ActivityHeatmapDayDto[];
  labs: ActivityHeatmapDayDto[];
  signups: ActivityHeatmapDayDto[];
  orgs: ActivityHeatmapDayDto[];
}

export interface DetailedAnalyticsDto {
  overview: AnalyticsOverviewDto;
  funnel: FunnelStageDto[];
  countries: CountryDistributionDto[];
  subscriptionBreakdown: SubscriptionBreakdownDto[];
  heatmap: ActivityHeatmapDayDto[];
  heatmaps?: MultiMetricHeatmapsDto;
  pwnbox: PwnboxAnalyticsDto;
  sessionStats?: UserSessionAnalyticsDto;
}

/* ─── Observability (GET /admin/analytics/observability) ─────────────────── */

export type ObservabilityRange = '24h' | '7d' | '30d';

export interface RouteMetric {
  method: string;
  route: string;
  count: number;
  errors: number;
  avgMs: number;
  p95Ms: number;
}

export interface QueryMetric {
  fingerprint: string;
  count: number;
  avgMs: number;
  maxMs: number;
  totalMs: number;
}

export type JobStatus = 'succeeded' | 'failed' | 'running' | 'never';

export interface JobMetric {
  name: string;
  label: string;
  intervalSeconds: number;
  lastRunAt: string | null;
  lastDurationMs: number | null;
  lastStatus: JobStatus;
  lastError: string | null;
  nextRunAt: string | null;
  succeeded: number;
  failed: number;
}

export interface JobFailure {
  name: string;
  label: string;
  at: string;
  durationMs: number;
  error: string;
}

export interface ObservabilityDto {
  range: ObservabilityRange;
  generatedAt: string;
  bucket: 'hour' | 'day';
  requests: {
    total: number;
    errorRate: number;
    clientErrorRate: number;
    p50Ms: number;
    p95Ms: number;
    p99Ms: number;
    requestsPerMinute: number;
    series: Array<{ bucket: string; count: number; errors: number; p95Ms: number }>;
    statusBreakdown: Array<{ status: '2xx' | '3xx' | '4xx' | '5xx'; count: number }>;
    topRoutes: RouteMetric[];
    slowestRoutes: RouteMetric[];
  };
  database: {
    totalQueries: number;
    avgMs: number;
    p95Ms: number;
    slowCount: number;
    slowThresholdMs: number;
    series: Array<{ bucket: string; count: number; avgMs: number }>;
    topQueries: QueryMetric[];
    heaviestQueries: QueryMetric[];
    slowQueries: Array<{ fingerprint: string; durationMs: number; at: string }>;
  };
  jobs: {
    items: JobMetric[];
    recentFailures: JobFailure[];
    totals: { succeeded: number; failed: number };
  };
  pageViews: {
    total: number;
    uniqueVisitors: number;
    series: Array<{ bucket: string; views: number; visitors: number }>;
    topPages: Array<{ path: string; views: number; visitors: number }>;
  };
  revenue: {
    hasData: boolean;
    currency: string;
    totalInRange: number;
    mrr: number;
    activeSubscriptions: number;
    newSubscriptions: number;
    churnedSubscriptions: number;
    failedPayments: number;
    refunds: number;
    series: Array<{ bucket: string; amount: number }>;
    byPlan: Array<{ plan: string; subscriptions: number; mrr: number }>;
  };
}
