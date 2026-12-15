import { useMemo, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { EmptyState, TabSwitcher } from '@/shared/components';
import { TELEMETRY_TOKENS, SURFACE_TOKENS } from '@/shared/constants';
import { evenTickInterval, gridWithoutMeasuring, xAxisTick, yAxisTick } from '../utils/chartAxis';
import '../styles/analytics-admin.css';

export interface ActivityTrendPoint {
  date: string;
  activeUsers: number;
  newSignups: number;
  courseCompletions?: number;
}

interface ActivityLineChartProps {
  data: ActivityTrendPoint[];
  height?: number;
  days?: number;
  ranges?: readonly number[];
  onDaysChange?: (days: number) => void;
  className?: string;
}

export function ActivityLineChart({
  data,
  height = 270,
  days = 14,
  ranges = [7, 14, 30, 90],
  onDaysChange,
  className = '',
}: ActivityLineChartProps) {
  const [visibleSeries, setVisibleSeries] = useState({
    activeUsers: true,
    newSignups: true,
    courseCompletions: true,
  });

  const maxVal = useMemo(() => {
    if (!data || data.length === 0) return 10;
    return Math.max(
      ...data.map((d) => Math.max(d.activeUsers, d.newSignups, d.courseCompletions ?? 0)),
      10,
    );
  }, [data]);

  if (!data || data.length === 0) {
    return (
      <EmptyState
        icon="history"
        title="No activity recorded for this period"
        className={className}
      />
    );
  }

  return (
    <div className={`flex flex-col gap-3 w-full ${className}`}>
      {/* Header with Title & Range Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-card-foreground">
            Platform activity trajectory
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {onDaysChange && (
            <TabSwitcher
              ariaLabel="Activity window"
              value={String(days)}
              onChange={(val) => onDaysChange(Number(val))}
              className="shrink-0"
              items={ranges.map((d) => ({
                id: String(d),
                label: `${d}D`,
                icon: 'calendar' as const,
              }))}
            />
          )}
        </div>
      </div>

      {/* Series toggles: aria-pressed carries the on/off state into the state layer */}
      <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
        <button
          type="button"
          aria-pressed={visibleSeries.activeUsers}
          onClick={() => setVisibleSeries((prev) => ({ ...prev, activeUsers: !prev.activeUsers }))}
          className="state-layer analytics-legend-toggle inline-flex items-center gap-1.5 rounded-sm px-2 py-1 cursor-pointer pointer-coarse:min-h-11"
        >
          <span
            className="analytics-legend-toggle__swatch w-2 h-2 rounded-full inline-block shrink-0"
            style={{ backgroundColor: TELEMETRY_TOKENS.activeLearners }}
          />
          <span className="analytics-legend-toggle__label text-card-foreground font-medium">
            Active learners
          </span>
        </button>

        <button
          type="button"
          aria-pressed={visibleSeries.newSignups}
          onClick={() => setVisibleSeries((prev) => ({ ...prev, newSignups: !prev.newSignups }))}
          className="state-layer analytics-legend-toggle inline-flex items-center gap-1.5 rounded-sm px-2 py-1 cursor-pointer pointer-coarse:min-h-11"
        >
          <span
            className="analytics-legend-toggle__swatch w-2 h-2 rounded-full inline-block shrink-0"
            style={{ backgroundColor: TELEMETRY_TOKENS.newSignups }}
          />
          <span className="analytics-legend-toggle__label text-card-foreground font-medium">
            New signups
          </span>
        </button>

        {data.some((d) => d.courseCompletions !== undefined) && (
          <button
            type="button"
            aria-pressed={visibleSeries.courseCompletions}
            onClick={() =>
              setVisibleSeries((prev) => ({
                ...prev,
                courseCompletions: !prev.courseCompletions,
              }))
            }
            className="state-layer analytics-legend-toggle inline-flex items-center gap-1.5 rounded-sm px-2 py-1 cursor-pointer pointer-coarse:min-h-11"
          >
            <span
              className="analytics-legend-toggle__swatch w-2 h-2 rounded-full inline-block shrink-0"
              style={{ backgroundColor: TELEMETRY_TOKENS.completions }}
            />
            <span className="analytics-legend-toggle__label text-card-foreground font-medium">
              Completions
            </span>
          </button>
        )}
      </div>

      {/* Main Pixelated Line Chart Canvas */}
      <div className="w-full min-w-0 max-w-full overflow-hidden" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
            {/* LED Matrix Dotted Grid Lines */}
            <CartesianGrid
              {...gridWithoutMeasuring}
              strokeDasharray="1 3"
              stroke="var(--color-border-subtle)"
              vertical={false}
            />
            <XAxis
              interval={evenTickInterval(data.length)}
              dataKey="date"
              stroke="var(--color-text-tertiary)"
              tick={xAxisTick}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-border-default)' }}
            />
            <YAxis
              interval={0}
              stroke="var(--color-text-tertiary)"
              tick={yAxisTick}
              tickLine={false}
              axisLine={{ stroke: 'var(--color-border-default)' }}
              domain={[0, Math.ceil(maxVal * 1.15)]}
              allowDecimals={false}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload || payload.length === 0) return null;
                return (
                  <div className="motion-fade-in border border-border bg-surface p-2.5 shadow-xl font-mono text-xs rounded-lg">
                    <div className="font-bold text-card-foreground mb-2">
                      <span>Date: {label}</span>
                    </div>
                    <div className="space-y-1">
                      {payload.map((entry) => (
                        <div
                          key={entry.name}
                          className="flex items-center justify-between gap-4 text-caption"
                        >
                          <span
                            className="flex items-center gap-1.5"
                            style={{ color: entry.color }}
                          >
                            <span className="w-2 h-2" style={{ backgroundColor: entry.color }} />
                            {entry.name}:
                          </span>
                          <span className="font-bold text-card-foreground">
                            {Number(entry.value).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              }}
            />

            {visibleSeries.activeUsers && (
              <Line
                isAnimationActive={false}
                type="monotone"
                dataKey="activeUsers"
                name="Active Learners"
                stroke={TELEMETRY_TOKENS.activeLearners}
                strokeWidth={2}
                dot={{
                  r: 2.5,
                  strokeWidth: 1.5,
                  fill: TELEMETRY_TOKENS.activeLearners,
                  stroke: TELEMETRY_TOKENS.activeLearners,
                }}
                activeDot={{
                  r: 5,
                  strokeWidth: 2,
                  fill: TELEMETRY_TOKENS.activeLearners,
                  stroke: SURFACE_TOKENS.paper,
                }}
              />
            )}

            {visibleSeries.newSignups && (
              <Line
                isAnimationActive={false}
                type="monotone"
                dataKey="newSignups"
                name="New Signups"
                stroke={TELEMETRY_TOKENS.newSignups}
                strokeWidth={1.75}
                dot={{
                  r: 2.5,
                  strokeWidth: 1.5,
                  fill: TELEMETRY_TOKENS.newSignups,
                  stroke: TELEMETRY_TOKENS.newSignups,
                }}
                activeDot={{
                  r: 5,
                  strokeWidth: 2,
                  fill: TELEMETRY_TOKENS.newSignups,
                  stroke: SURFACE_TOKENS.paper,
                }}
              />
            )}

            {visibleSeries.courseCompletions &&
              data.some((d) => d.courseCompletions !== undefined) && (
                <Line
                  isAnimationActive={false}
                  type="monotone"
                  dataKey="courseCompletions"
                  name="Completions"
                  stroke={TELEMETRY_TOKENS.completions}
                  strokeWidth={1.75}
                  dot={{
                    r: 2.5,
                    strokeWidth: 1.5,
                    fill: TELEMETRY_TOKENS.completions,
                    stroke: TELEMETRY_TOKENS.completions,
                  }}
                  activeDot={{
                    r: 5,
                    strokeWidth: 2,
                    fill: TELEMETRY_TOKENS.completions,
                    stroke: SURFACE_TOKENS.paper,
                  }}
                />
              )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default ActivityLineChart;
