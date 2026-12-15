import type { ReactNode } from 'react';
import { Icon, ProgressBar, type IconName } from '@/shared/components';
import type {
  CacheTelemetry,
  DatabaseTelemetry,
  HostTelemetry,
  PwnboxTelemetry,
  RequestTelemetry,
  SystemTelemetry,
  UserSessionTelemetry,
} from '../types';

interface SystemHealthProps {
  host?: HostTelemetry;
  pwnbox?: PwnboxTelemetry;
  cache?: CacheTelemetry;
  db?: DatabaseTelemetry;
  request?: RequestTelemetry;
  session?: UserSessionTelemetry;
  telemetry?: SystemTelemetry;
}

interface HealthRow {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  /** 0..100: renders a meter under the row. */
  percent?: number;
}

const STATUS_COPY: Record<
  SystemTelemetry['status'],
  { label: string; tone: string; icon: IconName }
> = {
  OPERATIONAL: { label: 'All systems operational', tone: 'text-success', icon: 'check-circle' },
  DEGRADED: { label: 'Degraded performance', tone: 'text-warning', icon: 'warning' },
  OUTAGE: { label: 'Service outage', tone: 'text-error', icon: 'error' },
};

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return minutes > 0 ? `${minutes}m` : 'under 1m';
}

const pct = (value: number) => `${Math.round(value)}%`;

function HealthGroup({ title, icon, rows }: { title: string; icon: IconName; rows: HealthRow[] }) {
  return (
    <section className="flex min-w-0 flex-col gap-1">
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold text-card-foreground">
        <Icon name={icon} size={18} />
        {title}
      </h3>
      <dl className="m-0 flex flex-col">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex flex-col gap-1.5 rounded-sm px-2 py-2 [transition:background-color_var(--motion-state)] hover:bg-(--surface-hover)"
          >
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <dt className="text-muted">{row.label}</dt>
              <dd className="m-0 text-end font-medium tabular-nums text-card-foreground">
                {row.value}
              </dd>
            </div>
            {row.percent !== undefined ? (
              <ProgressBar value={row.percent} label={row.label} size="sm" />
            ) : null}
            {row.detail ? (
              <p className="m-0 text-xs text-muted tabular-nums">{row.detail}</p>
            ) : null}
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Live platform health as plain Notion-style rows: host, services and lab capacity. No card. */
export function SystemHealth({
  host,
  pwnbox,
  cache,
  db,
  request,
  session,
  telemetry,
}: SystemHealthProps) {
  const status = telemetry ? STATUS_COPY[telemetry.status] : null;

  const hostRows: HealthRow[] = host
    ? [
        {
          label: 'CPU',
          value: pct(host.activeCpuLoadPercent),
          percent: host.activeCpuLoadPercent,
          detail: `${host.cpuCores} cores, load ${host.loadAvg1m.toFixed(2)} / ${host.loadAvg5m.toFixed(2)} / ${host.loadAvg15m.toFixed(2)}`,
        },
        {
          label: 'Memory',
          value: pct(host.memoryUsagePercent),
          percent: host.memoryUsagePercent,
          detail: `${(host.usedMemoryMb / 1024).toFixed(1)} of ${(host.totalMemoryMb / 1024).toFixed(1)} GB`,
        },
        { label: 'API heap', value: `${Math.round(host.heapUsedMb)} MB` },
        { label: 'Host uptime', value: formatUptime(host.uptimeSeconds) },
      ]
    : [];

  const serviceRows: HealthRow[] = [
    ...(telemetry
      ? [
          (telemetry.requestsObserved ?? 1) > 0
            ? {
                label: 'API success rate',
                value: `${telemetry.responseSuccessRate < 100 ? telemetry.responseSuccessRate.toFixed(2) : '100'}%`,
                detail: `${Math.round(telemetry.avgLatencyMs)} ms median latency, last 24 h`,
              }
            : { label: 'API success rate', value: 'No traffic yet', detail: 'Last 24 h' },
        ]
      : []),
    ...(request
      ? [
          {
            label: 'Requests',
            value: `${request.avgRequestsPerMinute.toFixed(1)}/min`,
            detail: `${request.hourlyRequests.toLocaleString()} in the last hour`,
          },
        ]
      : []),
    ...(db
      ? [
          {
            label: 'Database',
            value: db.status === 'CONNECTED' ? 'Connected' : 'Error',
            detail: `${db.activeConnections} connections, ${db.threadsRunning} running, ${db.storageSizeHuman} stored`,
          },
        ]
      : []),
    ...(cache
      ? [
          {
            label: 'Cache hit ratio',
            value: cache.status === 'CONNECTED' ? pct(cache.hitRatioPercent) : 'Disconnected',
            percent: cache.status === 'CONNECTED' ? cache.hitRatioPercent : undefined,
            detail: `${cache.usedMemoryHuman} used`,
          },
        ]
      : []),
  ];

  const capacity = host?.allocatedCompute?.maxPodCapacity ?? pwnbox?.maxSimultaneousPods ?? 0;
  const labRows: HealthRow[] = pwnbox
    ? [
        {
          label: 'Running labs',
          value: capacity > 0 ? `${pwnbox.activePods} of ${capacity}` : pwnbox.activePods,
          percent: capacity > 0 ? (pwnbox.activePods / capacity) * 100 : undefined,
          detail: `${pwnbox.pendingPods} queued, ${pwnbox.errorPods} failing`,
        },
        {
          label: 'Lab compute',
          value: `${pwnbox.totalActiveCpuCores} cores, ${pwnbox.totalActiveRamGb} GB`,
          detail: `${(pwnbox.consumedRamGb ?? 0).toFixed(2)} GB actually used`,
        },
        {
          label: 'Average session',
          value:
            pwnbox.avgDurationMinutes > 0
              ? `${Math.round(pwnbox.avgDurationMinutes)} min`
              : 'No sessions yet',
        },
        ...(session
          ? [
              {
                label: 'Signed-in now',
                value: session.currentlyActiveUsers,
                detail: `${session.activeSessions} active sessions`,
              },
            ]
          : []),
      ]
    : [];

  return (
    <div className="flex flex-col gap-5">
      {status ? (
        <p className={`m-0 flex items-center gap-2 text-sm font-medium ${status.tone}`}>
          <Icon name={status.icon} size={18} />
          {status.label}
          {host || telemetry ? (
            <span className="font-normal text-muted">
              API up {formatUptime(telemetry?.uptimeSeconds ?? host?.uptimeSeconds ?? 0)}
            </span>
          ) : null}
        </p>
      ) : null}
      <div className="grid min-w-0 gap-x-10 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
        {hostRows.length > 0 ? <HealthGroup title="Host" icon="server" rows={hostRows} /> : null}
        {serviceRows.length > 0 ? (
          <HealthGroup title="Services" icon="layers" rows={serviceRows} />
        ) : null}
        {labRows.length > 0 ? <HealthGroup title="Labs" icon="container" rows={labRows} /> : null}
      </div>
    </div>
  );
}

export default SystemHealth;
