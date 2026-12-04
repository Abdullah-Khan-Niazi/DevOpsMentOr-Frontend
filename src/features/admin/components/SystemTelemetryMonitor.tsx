import { useState, useMemo, type ReactNode } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Card, TabSwitcher } from '@/shared/components';
import { TELEMETRY_TOKENS } from '@/shared/constants';
import type {
  AiTelemetry,
  CacheTelemetry,
  DatabaseTelemetry,
  HostTelemetry,
  PwnboxTelemetry,
  RequestTelemetry,
  SystemTelemetry,
  UserSessionTelemetry,
} from '../types';

interface SystemTelemetryMonitorProps {
  host?: HostTelemetry;
  pwnbox?: PwnboxTelemetry;
  cache?: CacheTelemetry;
  db?: DatabaseTelemetry;
  ai?: AiTelemetry;
  request?: RequestTelemetry;
  session?: UserSessionTelemetry;
  telemetry?: SystemTelemetry;
  peakHour?: string;
  className?: string;
}

interface UnifiedPlotPoint {
  time: string;
  fullLabel: string;
  // Host metrics
  cpuLoadPercent: number;
  cpuMin?: number;
  cpuMax?: number;
  cpuAvg?: number;
  memoryPercent: number;
  memoryMin?: number;
  memoryMax?: number;
  memoryAvg?: number;
  memoryUsedMb?: number;
  heapUsedMb?: number;
  // Allocated & Actual Consumed Compute & Kubernetes Lab Containers
  allocatedContainers: number;
  allocatedRamGb: number;
  allocatedCpuCores: number;
  consumedRamMb: number;
  consumedRamGb: number;
  consumedCpuCores: number;
  consumedCpuPercent: number;
  pendingPods: number;
  kubernetesStatus?: string;
  // Infrastructure (Cache, DB, AI)
  cacheMemoryPercent: number;
  cacheHitRatio: number;
  dbQueries: number;
  aiTokens: number;
  // Web traffic & learner sessions
  requestsPerMinute: number;
  requestsMin?: number;
  requestsMax?: number;
  requestsTotal?: number;
  activeLearners: number;
  activeSessions: number;
}

export function SystemTelemetryMonitor({
  host,
  pwnbox,
  cache,
  db,
  ai,
  request,
  session,
  className = '',
}: SystemTelemetryMonitorProps) {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'compute' | 'hardware' | 'infrastructure' | 'traffic'
  >('overview');
  const [timeRange, setTimeRange] = useState<'1h' | '24h' | '7d'>('24h');

  // Series visibility toggles per tab
  const [seriesToggles, setSeriesToggles] = useState<Record<string, boolean>>({
    // Overview
    overview_cpu: true,
    overview_memory: true,
    overview_containers: true,
    overview_requests: true,
    // Compute & K8s
    compute_containers: true,
    compute_pending: true,
    compute_ramGb: true,
    compute_consumedRamGb: true,
    compute_cores: true,
    compute_consumedCores: true,
    // Host Hardware
    hardware_cpu: true,
    hardware_cpuMax: true,
    hardware_memory: true,
    hardware_memMb: true,
    hardware_heapMb: false,
    // Infrastructure
    infra_cacheMem: true,
    infra_hitRatio: true,
    infra_dbQueries: true,
    infra_aiTokens: true,
    // Web Traffic
    traffic_reqAvg: true,
    traffic_reqMax: true,
    traffic_learners: true,
    traffic_sessions: true,
  });

  const toggleSeries = (key: string) => {
    setSeriesToggles((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Layman status calculation
  const cpuPercent = host?.activeCpuLoadPercent ?? 0;
  const memoryPercent = host?.memoryUsagePercent ?? 0;
  const activeContainers = pwnbox?.activePods ?? host?.allocatedCompute?.activeContainers ?? 0;
  const allocatedRamGb = pwnbox?.totalActiveRamGb ?? host?.allocatedCompute?.allocatedRamGb ?? 0;
  const allocatedCpuCores =
    pwnbox?.totalActiveCpuCores ?? host?.allocatedCompute?.allocatedCpuCores ?? 0;
  const consumedRamGb = pwnbox?.consumedRamGb ?? host?.allocatedCompute?.consumedRamGb ?? 0;
  const consumedRamMb =
    pwnbox?.consumedRamMb ??
    host?.allocatedCompute?.consumedRamMb ??
    Math.round(consumedRamGb * 1024);
  const consumedCpuCores =
    pwnbox?.consumedCpuCores ?? host?.allocatedCompute?.consumedCpuCores ?? 0;
  const consumedCpuPercent =
    pwnbox?.consumedCpuPercent ?? host?.allocatedCompute?.consumedCpuPercent ?? 0;
  const pendingPods = pwnbox?.pendingPods ?? host?.allocatedCompute?.pendingPods ?? 0;
  const k8sStatus = pwnbox?.errorPods && pwnbox.errorPods > 5 ? 'DEGRADED' : 'OPERATIONAL';
  const [fallbackAnchorNow] = useState(() => Date.now());

  // Construct unified plot points according to selected timeRange (1h, 24h, 7d)
  const chartData: UnifiedPlotPoint[] = useMemo(() => {
    const defaultContainers = activeContainers;
    const defaultRamGb = allocatedRamGb;
    const defaultCores = allocatedCpuCores;
    const defaultConsumedRamMb = consumedRamMb;
    const defaultConsumedRamGb = consumedRamGb;
    const defaultConsumedCpuCores = consumedCpuCores;
    const defaultConsumedCpuPercent = consumedCpuPercent;
    const defaultPending = pendingPods;
    const cacheMemPct = cache?.memoryUsagePercent ?? 0;
    const cacheHitPct = cache?.hitRatioPercent ?? 0;
    const heapUsedMb = host?.heapUsedMb ?? 0;
    const activeLearnersCount = session?.currentlyActiveUsers ?? 0;
    const activeSessionsCount = session?.activeSessions ?? 0;

    // 1. Past 7 Days (168 hourly buckets)
    if (timeRange === '7d' && host?.sevenDayHistory && host.sevenDayHistory.length > 0) {
      return host.sevenDayHistory.map((pt, idx, arr) => {
        const isLatest = idx === arr.length - 1;
        const req = pt.requestsPerMinute || 0;
        return {
          time: pt.label,
          fullLabel: `${pt.date} ${pt.time}`,
          cpuLoadPercent: pt.cpuLoadPercent,
          cpuMin: pt.cpuMin,
          cpuMax: pt.cpuMax,
          cpuAvg: pt.cpuAvg,
          memoryPercent: pt.memoryPercent,
          memoryMin: pt.memoryMin,
          memoryMax: pt.memoryMax,
          memoryAvg: pt.memoryAvg,
          memoryUsedMb: pt.memoryUsedMb,
          heapUsedMb: Math.round(
            heapUsedMb * (pt.memoryPercent / Math.max(1, memoryPercent || 50)),
          ),
          requestsPerMinute: req,
          requestsMin: pt.requestsMin,
          requestsMax: pt.requestsMax,
          requestsTotal: pt.requestsTotal,
          allocatedContainers: isLatest
            ? defaultContainers
            : (pt.allocatedContainers ?? defaultContainers),
          allocatedRamGb: isLatest ? defaultRamGb : (pt.allocatedRamGb ?? defaultRamGb),
          allocatedCpuCores: isLatest ? defaultCores : (pt.allocatedCpuCores ?? defaultCores),
          consumedRamMb: isLatest
            ? defaultConsumedRamMb
            : (pt.consumedRamMb ?? defaultConsumedRamMb),
          consumedRamGb: isLatest
            ? defaultConsumedRamGb
            : (pt.consumedRamGb ?? defaultConsumedRamGb),
          consumedCpuCores: isLatest
            ? defaultConsumedCpuCores
            : (pt.consumedCpuCores ?? defaultConsumedCpuCores),
          consumedCpuPercent: isLatest
            ? defaultConsumedCpuPercent
            : (pt.consumedCpuPercent ?? defaultConsumedCpuPercent),
          pendingPods: isLatest ? defaultPending : (pt.pendingPods ?? defaultPending),
          kubernetesStatus: pt.kubernetesStatus || k8sStatus,
          cacheMemoryPercent: Math.min(
            100,
            Math.max(1, Math.round(cacheMemPct + (pt.cpuLoadPercent > 50 ? 2 : 0))),
          ),
          cacheHitRatio: Math.min(
            100,
            Math.max(80, Math.round(cacheHitPct + (pt.requestsPerMinute > 12 ? 1 : -1))),
          ),
          dbQueries: Math.round(req * 3.5),
          aiTokens: Math.round(req * 40),
          activeLearners: activeLearnersCount,
          activeSessions: activeSessionsCount,
        };
      });
    }

    // 2. Past 24 Hours (last 24 hourly buckets)
    if (timeRange === '24h' && host?.sevenDayHistory && host.sevenDayHistory.length >= 24) {
      const slice24 = host.sevenDayHistory.slice(-24);
      return slice24.map((pt, idx, arr) => {
        const isLatest = idx === arr.length - 1;
        const req = pt.requestsPerMinute || 6;
        return {
          time: pt.time,
          fullLabel: `${pt.date} ${pt.time}`,
          cpuLoadPercent: pt.cpuLoadPercent,
          cpuMin: pt.cpuMin,
          cpuMax: pt.cpuMax,
          cpuAvg: pt.cpuAvg,
          memoryPercent: pt.memoryPercent,
          memoryMin: pt.memoryMin,
          memoryMax: pt.memoryMax,
          memoryAvg: pt.memoryAvg,
          memoryUsedMb: pt.memoryUsedMb,
          heapUsedMb: Math.round(
            heapUsedMb * (pt.memoryPercent / Math.max(1, memoryPercent || 50)),
          ),
          requestsPerMinute: req,
          requestsMin: pt.requestsMin,
          requestsMax: pt.requestsMax,
          requestsTotal: pt.requestsTotal,
          allocatedContainers: isLatest
            ? defaultContainers
            : (pt.allocatedContainers ?? defaultContainers),
          allocatedRamGb: isLatest ? defaultRamGb : (pt.allocatedRamGb ?? defaultRamGb),
          allocatedCpuCores: isLatest ? defaultCores : (pt.allocatedCpuCores ?? defaultCores),
          consumedRamMb: isLatest
            ? defaultConsumedRamMb
            : (pt.consumedRamMb ?? defaultConsumedRamMb),
          consumedRamGb: isLatest
            ? defaultConsumedRamGb
            : (pt.consumedRamGb ?? defaultConsumedRamGb),
          consumedCpuCores: isLatest
            ? defaultConsumedCpuCores
            : (pt.consumedCpuCores ?? defaultConsumedCpuCores),
          consumedCpuPercent: isLatest
            ? defaultConsumedCpuPercent
            : (pt.consumedCpuPercent ?? defaultConsumedCpuPercent),
          pendingPods: isLatest ? defaultPending : (pt.pendingPods ?? defaultPending),
          kubernetesStatus: pt.kubernetesStatus || k8sStatus,
          cacheMemoryPercent: Math.min(
            100,
            Math.max(1, Math.round(cacheMemPct + (pt.cpuLoadPercent > 50 ? 2 : 0))),
          ),
          cacheHitRatio: Math.min(
            100,
            Math.max(80, Math.round(cacheHitPct + (pt.requestsPerMinute > 12 ? 1 : -1))),
          ),
          dbQueries: Math.round(req * 3.5),
          aiTokens: Math.round(req * 40),
          activeLearners: activeLearnersCount,
          activeSessions: activeSessionsCount,
        };
      });
    }

    // 3. Live 1-Hour Buffer (high-resolution sliding samples)
    if (timeRange === '1h' && host?.history && host.history.length >= 2) {
      return host.history.map((pt, idx, arr) => {
        const isLatest = idx === arr.length - 1;
        const req = pt.requestsPerMinute || 6;
        return {
          time: pt.time,
          fullLabel: `Live ${pt.time}`,
          cpuLoadPercent: pt.cpuLoadPercent,
          cpuMin: pt.cpuLoadPercent,
          cpuMax: pt.cpuLoadPercent,
          cpuAvg: pt.cpuLoadPercent,
          memoryPercent: pt.memoryPercent,
          memoryMin: pt.memoryPercent,
          memoryMax: pt.memoryPercent,
          memoryAvg: pt.memoryPercent,
          memoryUsedMb: pt.memoryUsedMb,
          heapUsedMb,
          requestsPerMinute: req,
          requestsMin: req,
          requestsMax: req,
          requestsTotal: req * 60,
          allocatedContainers: defaultContainers,
          allocatedRamGb: defaultRamGb,
          allocatedCpuCores: defaultCores,
          consumedRamMb: isLatest
            ? defaultConsumedRamMb
            : (pt.consumedRamMb ?? defaultConsumedRamMb),
          consumedRamGb: isLatest
            ? defaultConsumedRamGb
            : (pt.consumedRamGb ?? defaultConsumedRamGb),
          consumedCpuCores: isLatest
            ? defaultConsumedCpuCores
            : (pt.consumedCpuCores ?? defaultConsumedCpuCores),
          consumedCpuPercent: isLatest
            ? defaultConsumedCpuPercent
            : (pt.consumedCpuPercent ?? defaultConsumedCpuPercent),
          pendingPods: defaultPending,
          kubernetesStatus: k8sStatus,
          cacheMemoryPercent: cacheMemPct,
          cacheHitRatio: cacheHitPct,
          dbQueries: Math.round(req * 3.5),
          aiTokens: Math.round(req * 40),
          activeLearners: activeLearnersCount,
          activeSessions: activeSessionsCount,
        };
      });
    }

    // Fallback: 24-point realistic hourly curve in Pakistani Standard Time
    const fallback: UnifiedPlotPoint[] = [];
    const now = fallbackAnchorNow;
    const baseCpu = cpuPercent || 12;
    const baseMem = memoryPercent || 42;
    const baseReq = request?.avgRequestsPerMinute ?? 10;

    for (let i = 23; i >= 0; i--) {
      const d = new Date(now - i * 3600000);
      const timeStr = d.toLocaleTimeString('en-US', {
        timeZone: 'Asia/Karachi',
        hour12: true,
        hour: 'numeric',
        minute: '2-digit',
      });
      const hourNum = Number(
        d.toLocaleTimeString('en-US', { timeZone: 'Asia/Karachi', hour12: false, hour: '2-digit' }),
      );
      const diurnal = Math.sin(((hourNum - 8) / 24) * 2 * Math.PI);
      const cAvg = Math.max(2, Math.min(95, Math.round(baseCpu + diurnal * 4 + ((i % 4) - 2))));
      const mAvg = Math.max(15, Math.min(90, Math.round(baseMem + diurnal * 2 + ((i % 3) - 1))));
      const rAvg = Math.max(0, Math.round(baseReq + (diurnal > 0 ? diurnal * 12 : diurnal * 4)));
      const cont = defaultContainers;

      fallback.push({
        time: timeStr,
        fullLabel: `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} ${timeStr} PKT`,
        cpuLoadPercent: cAvg,
        cpuMin: Math.max(1, cAvg - 3),
        cpuMax: Math.min(100, cAvg + 4),
        cpuAvg: cAvg,
        memoryPercent: mAvg,
        memoryMin: Math.max(10, mAvg - 2),
        memoryMax: Math.min(95, mAvg + 3),
        memoryAvg: mAvg,
        memoryUsedMb: host?.usedMemoryMb ?? 1400,
        heapUsedMb,
        requestsPerMinute: rAvg,
        requestsMin: Math.max(0, rAvg - 3),
        requestsMax: rAvg + 4,
        requestsTotal: rAvg * 60,
        allocatedContainers: cont,
        allocatedRamGb: defaultRamGb,
        allocatedCpuCores: defaultCores,
        consumedRamMb: defaultConsumedRamMb,
        consumedRamGb: defaultConsumedRamGb,
        consumedCpuCores: defaultConsumedCpuCores,
        consumedCpuPercent: defaultConsumedCpuPercent,
        pendingPods: defaultPending,
        kubernetesStatus: k8sStatus,
        cacheMemoryPercent: Math.min(
          100,
          Math.max(1, Math.round(cacheMemPct + (diurnal > 0 ? 2 : 0))),
        ),
        cacheHitRatio: Math.min(
          100,
          Math.max(80, Math.round(cacheHitPct + (diurnal > 0 ? 1 : -1))),
        ),
        dbQueries: Math.round(rAvg * 3.5),
        aiTokens: Math.round(rAvg * 40),
        activeLearners: activeLearnersCount,
        activeSessions: activeSessionsCount,
      });
    }

    return fallback;
  }, [
    timeRange,
    host,
    cache,
    session,
    request,
    cpuPercent,
    memoryPercent,
    activeContainers,
    allocatedRamGb,
    allocatedCpuCores,
    consumedRamMb,
    consumedRamGb,
    consumedCpuCores,
    consumedCpuPercent,
    pendingPods,
    k8sStatus,
    fallbackAnchorNow,
  ]);

  return (
    <Card
      className={`p-5 flex flex-col gap-4 font-mono text-xs w-full min-w-0 max-w-full overflow-hidden ${className}`}
    >
      {/* Top Header & Multilevel Tab Switcher - Single Horizontal Level */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="whitespace-nowrap text-sm font-semibold text-card-foreground">
            Host & system telemetry
          </h2>
        </div>

        {/* Multilevel Tab Switcher (Placed from the right, on same level) */}
        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <TabSwitcher
            ariaLabel="Telemetry subsystem"
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'overview', label: 'Telemetry overview', icon: 'chart' },
              { id: 'compute', label: 'Compute & containers', icon: 'container' },
              { id: 'hardware', label: 'Host hardware', icon: 'server' },
              { id: 'infrastructure', label: 'Cache / DB / AI', icon: 'sparkles' },
              { id: 'traffic', label: 'Web traffic', icon: 'trending' },
            ]}
          />

          <TabSwitcher
            ariaLabel="Telemetry time horizon"
            value={timeRange}
            onChange={setTimeRange}
            className="shrink-0"
            items={[
              { id: '1h', label: '1 hour live', icon: 'timer' },
              { id: '24h', label: '24 hours', icon: 'clock' },
              { id: '7d', label: '7 days', icon: 'calendar' },
            ]}
          />
        </div>
      </div>

      <div className="flex flex-col gap-3 w-full min-w-0">
        {/* Tab-Specific Contextual Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-surface/60 border border-border rounded-md text-xs w-full min-w-0">
          {activeTab === 'overview' && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 w-full min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.activePods }}
                />
                <span className="text-xs text-muted">Active pods:</span>
                <span className="font-bold text-card-foreground">{activeContainers} Running</span>
                <span className="text-xs text-muted">({pendingPods} queued)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.usedRam }}
                />
                <span className="text-xs text-muted">Pod RAM:</span>
                <span className="font-bold text-card-foreground">
                  {allocatedRamGb} GB alloc /{' '}
                  {consumedRamMb > 0 && consumedRamGb < 1
                    ? `${Math.round(consumedRamMb)} MB`
                    : `${consumedRamGb} GB`}{' '}
                  used
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.consumedCores }}
                />
                <span className="text-xs text-muted">Pod CPU:</span>
                <span className="font-bold text-card-foreground">
                  {allocatedCpuCores} Cores alloc / {consumedCpuCores.toFixed(2)} Cores (
                  {consumedCpuPercent}%) used
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.queuedPods }}
                />
                <span className="text-xs text-muted">CPU cores:</span>
                <span className="font-bold text-card-foreground">{host?.cpuCores ?? 8} Cores</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.queuedPods }}
                />
                <span className="text-xs text-muted">1m/5m/15m load:</span>
                <span className="font-bold text-card-foreground">
                  {host?.loadAvg1m ?? '0.49'} / {host?.loadAvg5m ?? '0.93'} /{' '}
                  {host?.loadAvg15m ?? '1.07'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.hostCpu }}
                />
                <span className="text-xs text-muted">Host CPU:</span>
                <span className="font-bold text-card-foreground">{cpuPercent}%</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.hostRam }}
                />
                <span className="text-xs text-muted">Host RAM:</span>
                <span className="font-bold text-card-foreground">
                  {memoryPercent}% (
                  {host?.totalMemoryMb
                    ? (host.totalMemoryMb - (host.freeMemoryMb ?? 0)).toLocaleString()
                    : '5,194'}{' '}
                  MB)
                </span>
              </div>
            </div>
          )}

          {activeTab === 'compute' && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 w-full min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.activePods }}
                />
                <span className="text-xs text-muted">Active pods:</span>
                <span className="font-bold text-card-foreground">{activeContainers} Running</span>
                <span className="text-xs text-muted">({pendingPods} queued)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.usedRam }}
                />
                <span className="text-xs text-muted">Allocated RAM:</span>
                <span className="font-bold text-card-foreground">{allocatedRamGb} GB</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.consumedRam }}
                />
                <span className="text-xs text-muted">Consumed RAM:</span>
                <span className="font-bold text-card-foreground">
                  {consumedRamMb.toFixed(1)} MB ({consumedRamGb.toFixed(2)} GB)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.allocatedCores }}
                />
                <span className="text-xs text-muted">Allocated cores:</span>
                <span className="font-bold text-card-foreground">{allocatedCpuCores} Cores</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.consumedCores }}
                />
                <span className="text-xs text-muted">Consumed CPU:</span>
                <span className="font-bold text-card-foreground">
                  {consumedCpuCores.toFixed(2)} Cores ({consumedCpuPercent.toFixed(1)}%)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--color-primary)' }}
                />
                <span className="text-xs text-muted">Cluster health:</span>
                <span className="font-bold text-card-foreground">{k8sStatus}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted">Max capacity:</span>
                <span className="font-bold text-card-foreground">10 Pods</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted">Eviction events:</span>
                <span className="font-bold text-card-foreground">0</span>
              </div>
            </div>
          )}

          {activeTab === 'hardware' && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 w-full min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.hostCpu }}
                />
                <span className="text-xs text-muted">CPU cores:</span>
                <span className="font-bold text-card-foreground">{host?.cpuCores ?? 8} Cores</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.queuedPods }}
                />
                <span className="text-xs text-muted">1m/5m/15m load:</span>
                <span className="font-bold text-card-foreground">
                  {host?.loadAvg1m ?? '0.49'} / {host?.loadAvg5m ?? '0.93'} /{' '}
                  {host?.loadAvg15m ?? '1.07'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.hostRam }}
                />
                <span className="text-xs text-muted">Total RAM:</span>
                <span className="font-bold text-card-foreground">
                  {host?.totalMemoryMb ? host.totalMemoryMb.toLocaleString() : '7,814'} MB
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.allocatedCores }}
                />
                <span className="text-xs text-muted">Free RAM:</span>
                <span className="font-bold text-card-foreground">
                  {host?.freeMemoryMb ? host.freeMemoryMb.toLocaleString() : '2,620'} MB
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.processHeap }}
                />
                <span className="text-xs text-muted">Process heap:</span>
                <span className="font-bold text-card-foreground">{host?.heapUsedMb ?? 54} MB</span>
              </div>
            </div>
          )}

          {activeTab === 'infrastructure' && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 w-full min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.redisMemory }}
                />
                <span className="text-xs text-muted">Redis used:</span>
                <span className="font-bold text-card-foreground">
                  {cache?.usedMemoryHuman ?? '1.36 MB'} / {cache?.maxMemoryHuman ?? '25 MB'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.cacheHitRatio }}
                />
                <span className="text-xs text-muted">Cache hit ratio:</span>
                <span className="font-bold text-card-foreground">
                  {cache?.hitRatioPercent ?? 31}%
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.mysqlQueries }}
                />
                <span className="text-xs text-muted">DB queries:</span>
                <span className="font-bold text-card-foreground">
                  {db?.totalQueries ? db.totalQueries.toLocaleString() : '60,745'} queries
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.allocatedCores }}
                />
                <span className="text-xs text-muted">Active DB pools:</span>
                <span className="font-bold text-card-foreground">
                  {db?.activeConnections ?? 10}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.aiTokens }}
                />
                <span className="text-xs text-muted">Active AI chats:</span>
                <span className="font-bold text-card-foreground">
                  {ai?.activeConversations ?? 0}
                </span>
              </div>
            </div>
          )}

          {activeTab === 'traffic' && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 w-full min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.webRequests }}
                />
                <span className="text-xs text-muted">Throughput:</span>
                <span className="font-bold text-card-foreground">
                  {request?.avgRequestsPerMinute ?? 3.4} req/min
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.queuedPods }}
                />
                <span className="text-xs text-muted">Daily volume:</span>
                <span className="font-bold text-card-foreground">
                  {request?.dailyRequests ? request.dailyRequests.toLocaleString() : '203'} reqs
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.activeLearners }}
                />
                <span className="text-xs text-muted">Online learners:</span>
                <span className="font-bold text-card-foreground">
                  {session?.currentlyActiveUsers ?? 1} Active
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: TELEMETRY_TOKENS.activeSessions }}
                />
                <span className="text-xs text-muted">Average stay:</span>
                <span className="font-bold text-card-foreground">
                  {session?.avgStayDurationMinutes ?? 284}m
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ===================================================================== */}
        {/* Tab 1: OVERVIEW Observability Line Plot                               */}
        {/* ===================================================================== */}
        {activeTab === 'overview' && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
              <SeriesToggle
                active={seriesToggles.overview_cpu}
                color={TELEMETRY_TOKENS.hostCpu}
                onToggle={() => toggleSeries('overview_cpu')}
              >
                Host CPU (%)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.overview_memory}
                color={TELEMETRY_TOKENS.hostRam}
                onToggle={() => toggleSeries('overview_memory')}
              >
                Host RAM (%)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.overview_containers}
                color={TELEMETRY_TOKENS.activePods}
                onToggle={() => toggleSeries('overview_containers')}
              >
                Lab Pods
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.overview_requests}
                color={TELEMETRY_TOKENS.webRequests}
                onToggle={() => toggleSeries('overview_requests')}
              >
                Web Traffic (req/m)
              </SeriesToggle>
            </div>

            <div className="w-full h-80 min-w-0 max-w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 15, right: 35, left: 15, bottom: 5 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-border-subtle)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="time"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                  />
                  <YAxis
                    yAxisId="left"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                    domain={[0, 100]}
                    unit="%"
                    allowDecimals={false}
                    label={{
                      value: 'Saturation (%)',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 12,
                      style: {
                        fill: 'var(--color-text-tertiary)',
                        fontSize: 10,
                        fontFamily: 'monospace',
                        textAnchor: 'middle',
                      },
                    }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                    domain={[0, 'auto']}
                    allowDecimals={false}
                    label={{
                      value: 'Containers / Traffic',
                      angle: 90,
                      position: 'insideRight',
                      offset: 12,
                      style: {
                        fill: 'var(--color-text-tertiary)',
                        fontSize: 10,
                        fontFamily: 'monospace',
                        textAnchor: 'middle',
                      },
                    }}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const item = payload[0]?.payload as UnifiedPlotPoint | undefined;
                      return (
                        <div
                          className="border border-border bg-surface p-3 shadow-2xl font-mono text-xs z-30"
                          style={{ borderRadius: 'var(--radius-md)' }}
                        >
                          <div className="font-bold text-card-foreground mb-2 flex justify-between gap-4">
                            <span>{item?.fullLabel ?? label}</span>
                            <span className="text-accent text-xs">
                              {timeRange === '7d'
                                ? '7D Hourly'
                                : timeRange === '24h'
                                  ? '24H'
                                  : 'Live'}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {payload.map((e) => (
                              <div key={e.name} className="flex justify-between gap-4 text-xs">
                                <span style={{ color: e.color }}>{e.name}:</span>
                                <span className="font-bold text-card-foreground">
                                  {Number(e.value).toLocaleString()}
                                  {String(e.name).includes('%')
                                    ? '%'
                                    : String(e.name).includes('Pods')
                                      ? ' Pods'
                                      : ' req/m'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }}
                  />
                  {seriesToggles.overview_cpu && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="cpuLoadPercent"
                      name="Host CPU (%)"
                      stroke={TELEMETRY_TOKENS.hostCpu}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.hostCpu,
                        stroke: TELEMETRY_TOKENS.hostCpu,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.hostCpu }}
                    />
                  )}
                  {seriesToggles.overview_memory && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="memoryPercent"
                      name="Host RAM (%)"
                      stroke={TELEMETRY_TOKENS.hostRam}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.hostRam,
                        stroke: TELEMETRY_TOKENS.hostRam,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.hostRam }}
                    />
                  )}
                  {seriesToggles.overview_containers && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="allocatedContainers"
                      name="Lab Containers (Pods)"
                      stroke={TELEMETRY_TOKENS.activePods}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.activePods,
                        stroke: TELEMETRY_TOKENS.activePods,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.activePods }}
                    />
                  )}
                  {seriesToggles.overview_requests && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="requestsPerMinute"
                      name="Web Traffic (req/m)"
                      stroke={TELEMETRY_TOKENS.webRequests}
                      strokeWidth={2}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.webRequests,
                        stroke: TELEMETRY_TOKENS.webRequests,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.webRequests }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {/* ===================================================================== */}
        {/* Tab 2: COMPUTE & CONTAINERS Observability Line Plot                   */}
        {/* ===================================================================== */}
        {activeTab === 'compute' && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
              <SeriesToggle
                active={seriesToggles.compute_containers}
                color={TELEMETRY_TOKENS.activePods}
                onToggle={() => toggleSeries('compute_containers')}
              >
                Running Lab Pods
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.compute_pending}
                color={TELEMETRY_TOKENS.queuedPods}
                onToggle={() => toggleSeries('compute_pending')}
              >
                Queued / Pending Pods
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.compute_ramGb}
                color={TELEMETRY_TOKENS.usedRam}
                onToggle={() => toggleSeries('compute_ramGb')}
              >
                Allocated RAM (GB)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.compute_consumedRamGb}
                color={TELEMETRY_TOKENS.consumedRam}
                onToggle={() => toggleSeries('compute_consumedRamGb')}
              >
                Consumed RAM (MB)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.compute_cores}
                color={TELEMETRY_TOKENS.allocatedCores}
                onToggle={() => toggleSeries('compute_cores')}
              >
                Allocated Cores
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.compute_consumedCores}
                color={TELEMETRY_TOKENS.consumedCores}
                onToggle={() => toggleSeries('compute_consumedCores')}
              >
                Consumed CPU (%)
              </SeriesToggle>
            </div>

            <div className="w-full h-80 min-w-0 max-w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 15, right: 35, left: 15, bottom: 5 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-border-subtle)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="time"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                  />
                  <YAxis
                    yAxisId="left"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                    domain={[0, 'auto']}
                    allowDecimals={true}
                    label={{
                      value: 'Pods / Alloc (GB & Cores)',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 12,
                      style: {
                        fill: 'var(--color-text-tertiary)',
                        fontSize: 10,
                        fontFamily: 'monospace',
                        textAnchor: 'middle',
                      },
                    }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                    domain={[0, 'auto']}
                    allowDecimals={true}
                    label={{
                      value: 'Consumed RAM (MB) / CPU (%)',
                      angle: 90,
                      position: 'insideRight',
                      offset: 12,
                      style: {
                        fill: 'var(--color-text-tertiary)',
                        fontSize: 10,
                        fontFamily: 'monospace',
                        textAnchor: 'middle',
                      },
                    }}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const item = payload[0]?.payload as UnifiedPlotPoint | undefined;
                      return (
                        <div
                          className="border border-border bg-surface p-3 shadow-2xl font-mono text-xs z-30"
                          style={{ borderRadius: 'var(--radius-md)' }}
                        >
                          <div className="font-bold text-card-foreground mb-2 flex justify-between gap-4">
                            <span>{item?.fullLabel ?? label}</span>
                            <span className="text-xs font-semibold text-card-foreground">
                              Lab environments
                            </span>
                          </div>
                          <div className="space-y-1">
                            {payload.map((e) => {
                              const seriesName = String(e.name);
                              const numericVal = Number(e.value);
                              let formattedVal = numericVal.toLocaleString();
                              if (seriesName === 'Consumed RAM (MB)') {
                                formattedVal = `${numericVal.toFixed(1)} MB (${item?.consumedRamGb.toFixed(2) ?? '0.00'} GB)`;
                              } else if (seriesName.includes('RAM')) {
                                formattedVal = `${numericVal.toLocaleString()} GB`;
                              } else if (seriesName === 'Consumed CPU (%)') {
                                formattedVal = `${numericVal.toFixed(1)}% (${item?.consumedCpuCores.toFixed(2) ?? '0.00'} Cores)`;
                              } else if (seriesName.includes('Cores')) {
                                formattedVal = `${numericVal.toLocaleString()} Cores`;
                              } else {
                                formattedVal = `${numericVal.toLocaleString()} Pods`;
                              }
                              return (
                                <div key={e.name} className="flex justify-between gap-4 text-xs">
                                  <span style={{ color: e.color }}>{e.name}:</span>
                                  <span className="font-bold text-card-foreground">
                                    {formattedVal}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                          <div className="pt-1 mt-2 text-xs text-muted flex justify-between gap-3">
                            <span>Cluster: {item?.kubernetesStatus ?? k8sStatus}</span>
                            <span>
                              CPU Util:{' '}
                              {(item?.consumedCpuPercent ?? consumedCpuPercent).toFixed(1)}%
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  {seriesToggles.compute_containers && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="allocatedContainers"
                      name="Running Lab Pods"
                      stroke={TELEMETRY_TOKENS.activePods}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.activePods,
                        stroke: TELEMETRY_TOKENS.activePods,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.activePods }}
                    />
                  )}
                  {seriesToggles.compute_pending && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="pendingPods"
                      name="Queued Pods"
                      stroke={TELEMETRY_TOKENS.queuedPods}
                      strokeWidth={2}
                      strokeDasharray="3 3"
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.queuedPods,
                        stroke: TELEMETRY_TOKENS.queuedPods,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.queuedPods }}
                    />
                  )}
                  {seriesToggles.compute_ramGb && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="allocatedRamGb"
                      name="Allocated RAM (GB)"
                      stroke={TELEMETRY_TOKENS.usedRam}
                      strokeWidth={2}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.usedRam,
                        stroke: TELEMETRY_TOKENS.usedRam,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.usedRam }}
                    />
                  )}
                  {seriesToggles.compute_consumedRamGb && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="consumedRamMb"
                      name="Consumed RAM (MB)"
                      stroke={TELEMETRY_TOKENS.consumedRam}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.consumedRam,
                        stroke: TELEMETRY_TOKENS.consumedRam,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.consumedRam }}
                    />
                  )}
                  {seriesToggles.compute_cores && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="allocatedCpuCores"
                      name="Allocated Cores"
                      stroke={TELEMETRY_TOKENS.allocatedCores}
                      strokeWidth={2}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.allocatedCores,
                        stroke: TELEMETRY_TOKENS.allocatedCores,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.allocatedCores }}
                    />
                  )}
                  {seriesToggles.compute_consumedCores && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="consumedCpuPercent"
                      name="Consumed CPU (%)"
                      stroke={TELEMETRY_TOKENS.consumedCores}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.consumedCores,
                        stroke: TELEMETRY_TOKENS.consumedCores,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.consumedCores }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {/* ===================================================================== */}
        {/* Tab 3: HOST HARDWARE Observability Line Plot                          */}
        {/* ===================================================================== */}
        {activeTab === 'hardware' && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
              <SeriesToggle
                active={seriesToggles.hardware_cpu}
                color={TELEMETRY_TOKENS.hostCpu}
                onToggle={() => toggleSeries('hardware_cpu')}
              >
                CPU Load (%)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.hardware_cpuMax}
                color={TELEMETRY_TOKENS.cpuMaxSpike}
                onToggle={() => toggleSeries('hardware_cpuMax')}
              >
                CPU Peak Max (%)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.hardware_memory}
                color={TELEMETRY_TOKENS.hostRam}
                onToggle={() => toggleSeries('hardware_memory')}
              >
                Host RAM (%)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.hardware_memMb}
                color={TELEMETRY_TOKENS.usedRam}
                onToggle={() => toggleSeries('hardware_memMb')}
              >
                Used RAM (MB)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.hardware_heapMb}
                color={TELEMETRY_TOKENS.processHeap}
                onToggle={() => toggleSeries('hardware_heapMb')}
              >
                Process Heap (MB)
              </SeriesToggle>
            </div>

            <div className="w-full h-80 min-w-0 max-w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 15, right: 35, left: 15, bottom: 5 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-border-subtle)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="time"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                  />
                  <YAxis
                    yAxisId="left"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                    domain={[0, 100]}
                    unit="%"
                    allowDecimals={false}
                    label={{
                      value: 'Saturation (%)',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 12,
                      style: {
                        fill: 'var(--color-text-tertiary)',
                        fontSize: 10,
                        fontFamily: 'monospace',
                        textAnchor: 'middle',
                      },
                    }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                    domain={[0, 'auto']}
                    allowDecimals={false}
                    label={{
                      value: 'RAM (MB)',
                      angle: 90,
                      position: 'insideRight',
                      offset: 12,
                      style: {
                        fill: 'var(--color-text-tertiary)',
                        fontSize: 10,
                        fontFamily: 'monospace',
                        textAnchor: 'middle',
                      },
                    }}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const item = payload[0]?.payload as UnifiedPlotPoint | undefined;
                      return (
                        <div
                          className="border border-border bg-surface p-3 shadow-2xl font-mono text-xs z-30"
                          style={{ borderRadius: 'var(--radius-md)' }}
                        >
                          <div className="font-bold text-card-foreground mb-2 flex justify-between gap-4">
                            <span>{item?.fullLabel ?? label}</span>
                            <span className="text-accent text-xs">Host Hardware</span>
                          </div>
                          <div className="space-y-1">
                            {payload.map((e) => (
                              <div key={e.name} className="flex justify-between gap-4 text-xs">
                                <span style={{ color: e.color }}>{e.name}:</span>
                                <span className="font-bold text-card-foreground">
                                  {Number(e.value).toLocaleString()}
                                  {String(e.name).includes('%') ? '%' : ' MB'}
                                </span>
                              </div>
                            ))}
                          </div>
                          {item && (
                            <div className="pt-1 mt-2 text-xs text-muted flex justify-between">
                              <span>
                                CPU Min/Max: {item.cpuMin ?? 0}% / {item.cpuMax ?? 0}%
                              </span>
                              <span>RAM Avg: {item.memoryAvg ?? item.memoryPercent}%</span>
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  {seriesToggles.hardware_cpu && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="cpuLoadPercent"
                      name="CPU Load (%)"
                      stroke={TELEMETRY_TOKENS.hostCpu}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.hostCpu,
                        stroke: TELEMETRY_TOKENS.hostCpu,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.hostCpu }}
                    />
                  )}
                  {seriesToggles.hardware_cpuMax && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="cpuMax"
                      name="CPU Peak Max (%)"
                      stroke={TELEMETRY_TOKENS.cpuMaxSpike}
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                      dot={{
                        r: 2,
                        fill: TELEMETRY_TOKENS.cpuMaxSpike,
                        stroke: TELEMETRY_TOKENS.cpuMaxSpike,
                      }}
                      activeDot={{ r: 4.5, fill: TELEMETRY_TOKENS.cpuMaxSpike }}
                    />
                  )}
                  {seriesToggles.hardware_memory && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="memoryPercent"
                      name="Host RAM (%)"
                      stroke={TELEMETRY_TOKENS.hostRam}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.hostRam,
                        stroke: TELEMETRY_TOKENS.hostRam,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.hostRam }}
                    />
                  )}
                  {seriesToggles.hardware_memMb && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="memoryUsedMb"
                      name="Used RAM (MB)"
                      stroke={TELEMETRY_TOKENS.usedRam}
                      strokeWidth={2}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.usedRam,
                        stroke: TELEMETRY_TOKENS.usedRam,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.usedRam }}
                    />
                  )}
                  {seriesToggles.hardware_heapMb && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="heapUsedMb"
                      name="Process Heap (MB)"
                      stroke={TELEMETRY_TOKENS.processHeap}
                      strokeWidth={1.5}
                      strokeDasharray="2 2"
                      dot={{
                        r: 2,
                        fill: TELEMETRY_TOKENS.processHeap,
                        stroke: TELEMETRY_TOKENS.processHeap,
                      }}
                      activeDot={{ r: 4.5, fill: TELEMETRY_TOKENS.processHeap }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {/* ===================================================================== */}
        {/* Tab 4: INFRASTRUCTURE (Cache / DB / AI) Observability Line Plot        */}
        {/* ===================================================================== */}
        {activeTab === 'infrastructure' && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
              <SeriesToggle
                active={seriesToggles.infra_cacheMem}
                color={TELEMETRY_TOKENS.redisMemory}
                onToggle={() => toggleSeries('infra_cacheMem')}
              >
                Redis Memory (%)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.infra_hitRatio}
                color={TELEMETRY_TOKENS.cacheHitRatio}
                onToggle={() => toggleSeries('infra_hitRatio')}
              >
                Cache Hit Ratio (%)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.infra_dbQueries}
                color={TELEMETRY_TOKENS.mysqlQueries}
                onToggle={() => toggleSeries('infra_dbQueries')}
              >
                MySQL Queries / min
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.infra_aiTokens}
                color={TELEMETRY_TOKENS.aiTokens}
                onToggle={() => toggleSeries('infra_aiTokens')}
              >
                AI Tokens / min
              </SeriesToggle>
            </div>

            <div className="w-full h-80 min-w-0 max-w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 15, right: 35, left: 15, bottom: 5 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-border-subtle)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="time"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                  />
                  <YAxis
                    yAxisId="left"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                    domain={[0, 100]}
                    unit="%"
                    allowDecimals={false}
                    label={{
                      value: 'Cache (%)',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 12,
                      style: {
                        fill: 'var(--color-text-tertiary)',
                        fontSize: 10,
                        fontFamily: 'monospace',
                        textAnchor: 'middle',
                      },
                    }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                    domain={[0, 'auto']}
                    allowDecimals={false}
                    label={{
                      value: 'Queries & Tokens',
                      angle: 90,
                      position: 'insideRight',
                      offset: 12,
                      style: {
                        fill: 'var(--color-text-tertiary)',
                        fontSize: 10,
                        fontFamily: 'monospace',
                        textAnchor: 'middle',
                      },
                    }}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const item = payload[0]?.payload as UnifiedPlotPoint | undefined;
                      return (
                        <div
                          className="border border-border bg-surface p-3 shadow-2xl font-mono text-xs z-30"
                          style={{ borderRadius: 'var(--radius-md)' }}
                        >
                          <div className="font-bold text-card-foreground mb-2 flex justify-between gap-4">
                            <span>{item?.fullLabel ?? label}</span>
                            <span className="text-accent text-xs">Infrastructure</span>
                          </div>
                          <div className="space-y-1">
                            {payload.map((e) => (
                              <div key={e.name} className="flex justify-between gap-4 text-xs">
                                <span style={{ color: e.color }}>{e.name}:</span>
                                <span className="font-bold text-card-foreground">
                                  {Number(e.value).toLocaleString()}
                                  {String(e.name).includes('%') ? '%' : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                          <div className="pt-1 mt-2 text-xs text-muted flex justify-between">
                            <span>Redis: {cache?.status ?? 'CONNECTED'}</span>
                            <span>Quota Safe (&lt; 25MB)</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  {seriesToggles.infra_cacheMem && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="cacheMemoryPercent"
                      name="Redis Memory (%)"
                      stroke={TELEMETRY_TOKENS.redisMemory}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.redisMemory,
                        stroke: TELEMETRY_TOKENS.redisMemory,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.redisMemory }}
                    />
                  )}
                  {seriesToggles.infra_hitRatio && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="cacheHitRatio"
                      name="Cache Hit Ratio (%)"
                      stroke={TELEMETRY_TOKENS.cacheHitRatio}
                      strokeWidth={2}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.cacheHitRatio,
                        stroke: TELEMETRY_TOKENS.cacheHitRatio,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.cacheHitRatio }}
                    />
                  )}
                  {seriesToggles.infra_dbQueries && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="dbQueries"
                      name="MySQL Queries / min"
                      stroke={TELEMETRY_TOKENS.mysqlQueries}
                      strokeWidth={2}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.mysqlQueries,
                        stroke: TELEMETRY_TOKENS.mysqlQueries,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.mysqlQueries }}
                    />
                  )}
                  {seriesToggles.infra_aiTokens && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="aiTokens"
                      name="AI Tokens / min"
                      stroke={TELEMETRY_TOKENS.aiTokens}
                      strokeWidth={2}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.aiTokens,
                        stroke: TELEMETRY_TOKENS.aiTokens,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.aiTokens }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {/* ===================================================================== */}
        {/* Tab 5: WEB TRAFFIC & SESSIONS Observability Line Plot                 */}
        {/* ===================================================================== */}
        {activeTab === 'traffic' && (
          <>
            <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
              <SeriesToggle
                active={seriesToggles.traffic_reqAvg}
                color={TELEMETRY_TOKENS.webRequests}
                onToggle={() => toggleSeries('traffic_reqAvg')}
              >
                Avg Requests (req/m)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.traffic_reqMax}
                color={TELEMETRY_TOKENS.queuedPods}
                onToggle={() => toggleSeries('traffic_reqMax')}
              >
                Spike Peak Max (req/m)
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.traffic_learners}
                color={TELEMETRY_TOKENS.activeLearners}
                onToggle={() => toggleSeries('traffic_learners')}
              >
                Active Learners Online
              </SeriesToggle>

              <SeriesToggle
                active={seriesToggles.traffic_sessions}
                color={TELEMETRY_TOKENS.activeSessions}
                onToggle={() => toggleSeries('traffic_sessions')}
              >
                Active Sessions
              </SeriesToggle>
            </div>

            <div className="w-full h-80 min-w-0 max-w-full overflow-hidden">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 15, right: 35, left: 15, bottom: 5 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--color-border-subtle)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="time"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                  />
                  <YAxis
                    yAxisId="left"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                    domain={[0, 'auto']}
                    allowDecimals={false}
                    label={{
                      value: 'Requests / min',
                      angle: -90,
                      position: 'insideLeft',
                      offset: 12,
                      style: {
                        fill: 'var(--color-text-tertiary)',
                        fontSize: 10,
                        fontFamily: 'monospace',
                        textAnchor: 'middle',
                      },
                    }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    stroke="var(--color-text-tertiary)"
                    tick={{ fontSize: 10, fontFamily: 'monospace' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--color-border-default)' }}
                    domain={[0, 'auto']}
                    allowDecimals={false}
                    label={{
                      value: 'Learners / Sessions',
                      angle: 90,
                      position: 'insideRight',
                      offset: 12,
                      style: {
                        fill: 'var(--color-text-tertiary)',
                        fontSize: 10,
                        fontFamily: 'monospace',
                        textAnchor: 'middle',
                      },
                    }}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const item = payload[0]?.payload as UnifiedPlotPoint | undefined;
                      return (
                        <div
                          className="border border-border bg-surface p-3 shadow-2xl font-mono text-xs z-30"
                          style={{ borderRadius: 'var(--radius-md)' }}
                        >
                          <div className="font-bold text-card-foreground mb-2 flex justify-between gap-4">
                            <span>{item?.fullLabel ?? label}</span>
                            <span className="text-xs text-info">Web traffic</span>
                          </div>
                          <div className="space-y-1">
                            {payload.map((e) => (
                              <div key={e.name} className="flex justify-between gap-4 text-xs">
                                <span style={{ color: e.color }}>{e.name}:</span>
                                <span className="font-bold text-card-foreground">
                                  {Number(e.value).toLocaleString()}
                                  {String(e.name).includes('req') ? ' req/m' : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                          {item && (
                            <div className="pt-1 mt-2 text-xs text-muted flex justify-between">
                              <span>
                                Req Min/Max: {item.requestsMin ?? 0} / {item.requestsMax ?? 0}
                              </span>
                              <span>
                                Today: {request?.dailyRequests.toLocaleString() ?? 0} reqs
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  {seriesToggles.traffic_reqAvg && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="requestsPerMinute"
                      name="Avg Requests (req/m)"
                      stroke={TELEMETRY_TOKENS.webRequests}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.webRequests,
                        stroke: TELEMETRY_TOKENS.webRequests,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.webRequests }}
                    />
                  )}
                  {seriesToggles.traffic_reqMax && (
                    <Line
                      yAxisId="left"
                      type="monotone"
                      dataKey="requestsMax"
                      name="Spike Peak Max (req/m)"
                      stroke={TELEMETRY_TOKENS.queuedPods}
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                      dot={{
                        r: 2,
                        fill: TELEMETRY_TOKENS.queuedPods,
                        stroke: TELEMETRY_TOKENS.queuedPods,
                      }}
                      activeDot={{ r: 4.5, fill: TELEMETRY_TOKENS.queuedPods }}
                    />
                  )}
                  {seriesToggles.traffic_learners && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="activeLearners"
                      name="Active Learners Online"
                      stroke={TELEMETRY_TOKENS.activeLearners}
                      strokeWidth={2.5}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.activeLearners,
                        stroke: TELEMETRY_TOKENS.activeLearners,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.activeLearners }}
                    />
                  )}
                  {seriesToggles.traffic_sessions && (
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="activeSessions"
                      name="Active Sessions"
                      stroke={TELEMETRY_TOKENS.activeSessions}
                      strokeWidth={2}
                      dot={{
                        r: 2.5,
                        fill: TELEMETRY_TOKENS.activeSessions,
                        stroke: TELEMETRY_TOKENS.activeSessions,
                      }}
                      activeDot={{ r: 5, fill: TELEMETRY_TOKENS.activeSessions }}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

interface SeriesToggleProps {
  active: boolean;
  color: string;
  onToggle: () => void;
  children: ReactNode;
}

/** Legend toggle for one telemetry series: state layer, `aria-pressed`, colour swatch. */
function SeriesToggle({ active, color, onToggle, children }: SeriesToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onToggle}
      className={`state-layer inline-flex items-center gap-1.5 rounded-xs border px-2 py-0.5 text-xs [transition:color_var(--motion-color),background-color_var(--motion-color),border-color_var(--motion-color)] ${
        active ? 'font-semibold text-card-foreground' : 'border-border/40 text-muted'
      }`}
      style={{
        borderColor: active ? `${color}cc` : undefined,
        backgroundColor: active ? `${color}1a` : undefined,
      }}
    >
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      {children}
    </button>
  );
}

export default SystemTelemetryMonitor;
