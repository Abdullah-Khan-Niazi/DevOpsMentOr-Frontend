import { useEffect, useRef, useState } from 'react';
import { TabSwitcher } from '@/shared/components';
import '../styles/analytics-admin.css';
import type { ActivityHeatmapDayDto, MultiMetricHeatmapsDto } from '../types';

export type HeatmapMetricKey = 'activity' | 'logins' | 'labs' | 'signups' | 'orgs';

interface ContributionHeatmapProps {
  data?: ActivityHeatmapDayDto[];
  heatmaps?: MultiMetricHeatmapsDto;
  weeksCount?: number;
  className?: string;
}

interface MetricTabConfig {
  key: HeatmapMetricKey;
  label: string;
  nounSingle: string;
  nounPlural: string;
  description: string;
}

const METRIC_TABS: MetricTabConfig[] = [
  {
    key: 'activity',
    label: 'Platform Activity',
    nounSingle: 'interaction event',
    nounPlural: 'interaction events',
    description: 'Daily learning actions, lesson views, and quiz evaluations',
  },
  {
    key: 'logins',
    label: 'User Logins',
    nounSingle: 'learner login',
    nounPlural: 'learner logins',
    description: 'Successful authenticated sessions and portal accesses',
  },
  {
    key: 'labs',
    label: 'Labs Completed',
    nounSingle: 'lab session',
    nounPlural: 'lab sessions',
    description: 'Active Docker/K8s lab environment instances started',
  },
  {
    key: 'signups',
    label: 'New Signups',
    nounSingle: 'new account',
    nounPlural: 'new accounts',
    description: 'New learner and educator profile registrations',
  },
  {
    key: 'orgs',
    label: 'New Organizations',
    nounSingle: 'organization tenant',
    nounPlural: 'organization tenants',
    description: 'New university and enterprise workspace onboardings',
  },
];

export function ContributionHeatmap({
  data = [],
  heatmaps,
  weeksCount = 12,
  className = '',
}: ContributionHeatmapProps) {
  const [activeMetric, setActiveMetric] = useState<HeatmapMetricKey>('activity');
  const [hoveredDay, setHoveredDay] = useState<{ date: string; count: number } | null>(null);

  const currentTab = METRIC_TABS.find((t) => t.key === activeMetric) ?? METRIC_TABS[0]!;

  // Determine which data array to render based on activeMetric
  const activeData: ActivityHeatmapDayDto[] =
    heatmaps && heatmaps[activeMetric] && heatmaps[activeMetric].length > 0
      ? heatmaps[activeMetric]
      : data;

  // Map dates for fast O(1) lookup
  const dateMap = new Map<string, { count: number; level: number }>();
  for (const item of activeData) {
    dateMap.set(item.date, { count: item.count, level: item.level });
  }

  // Fit as many whole weeks as the container allows (no inner horizontal scroll).
  const matrixRef = useRef<HTMLDivElement>(null);
  const [fitWeeks, setFitWeeks] = useState(weeksCount);
  useEffect(() => {
    const el = matrixRef.current;
    if (!el) return;
    const measure = () => {
      // 2rem day-label gutter + 0.5rem gap; each week column is 0.75rem + 0.1875rem gap.
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const usable = el.clientWidth - 2.5 * rem;
      const perWeek = 0.9375 * rem;
      setFitWeeks(Math.max(4, Math.min(weeksCount, Math.floor(usable / perWeek))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [weeksCount]);

  // Day grid: columns are calendar weeks (Sun..Sat rows), the last column ends today (UTC,
  // matching the API's date keys), so the Mon/Wed/Fri row labels are truthful.
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const DAY_MS = 24 * 60 * 60 * 1000;
  const todayDow = new Date(todayUtc).getUTCDay();
  const firstColumnStart = todayUtc - todayDow * DAY_MS - (fitWeeks - 1) * 7 * DAY_MS;
  const dayCells: { date: string; count: number; level: number; dayOfWeek: number }[] = [];

  for (let i = 0; i < fitWeeks * 7; i++) {
    const t = firstColumnStart + i * DAY_MS;
    if (t > todayUtc) break; // no future days
    const key = new Date(t).toISOString().slice(0, 10);
    const match = dateMap.get(key);
    dayCells.push({
      date: key,
      count: match?.count ?? 0,
      level: match?.level ?? 0,
      dayOfWeek: i % 7,
    });
  }

  // Totals describe exactly the days drawn, so they always agree with the grid.
  let totalEventsInWindow = 0;
  let maxCount = 0;
  let peakDate = '';
  for (const cell of dayCells) {
    totalEventsInWindow += cell.count;
    if (cell.count > maxCount) {
      maxCount = cell.count;
      peakDate = cell.date;
    }
  }

  // Group into columns of 7 days (weeks)
  const weeks: (typeof dayCells)[] = [];
  for (let i = 0; i < dayCells.length; i += 7) {
    weeks.push(dayCells.slice(i, i + 7));
  }

  // Month label markers
  const monthLabels: { label: string; colIndex: number }[] = [];
  let lastMonth = '';
  weeks.forEach((week, wIdx) => {
    const firstDay = week[0];
    if (firstDay) {
      const monthStr = new Date(`${firstDay.date}T00:00:00Z`).toLocaleString('default', {
        month: 'short',
        timeZone: 'UTC',
      });
      if (monthStr !== lastMonth) {
        monthLabels.push({ label: monthStr, colIndex: wIdx });
        lastMonth = monthStr;
      }
    }
  });

  const getCellColor = (level: number) => {
    // Paper & Ink heat ramp: pearl base deepening to full ink by intensity
    switch (level) {
      case 1:
        return 'color-mix(in srgb, var(--ink) 25%, var(--pearl-100))';
      case 2:
        return 'color-mix(in srgb, var(--ink) 50%, var(--pearl-100))';
      case 3:
        return 'color-mix(in srgb, var(--ink) 75%, var(--pearl-100))';
      case 4:
        return 'var(--ink)';
      default:
        return 'var(--pearl-200)';
    }
  };

  const formatReadableDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr + 'T00:00:00');
      return d.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <div className={`flex flex-col gap-4 w-full min-w-0 max-w-full overflow-hidden ${className}`}>
      {/* Metric Selector Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <TabSwitcher<HeatmapMetricKey>
          ariaLabel="Heatmap metric"
          value={activeMetric}
          onChange={setActiveMetric}
          items={METRIC_TABS.map((tab) => ({
            id: tab.key,
            label: tab.label,
            title: tab.description,
            icon:
              tab.key === 'activity'
                ? 'trending'
                : tab.key === 'logins'
                  ? 'login'
                  : tab.key === 'labs'
                    ? 'lab'
                    : tab.key === 'signups'
                      ? 'person-add'
                      : 'organization',
          }))}
        />

        <div className="flex items-center gap-3 text-caption font-mono text-muted">
          <span>
            Window Total:{' '}
            <strong className="text-card-foreground">{totalEventsInWindow.toLocaleString()}</strong>
          </span>
          {maxCount > 0 && (
            <span>
              Peak Day:{' '}
              <strong className="text-accent">
                {maxCount} ({peakDate})
              </strong>
            </span>
          )}
        </div>
      </div>

      {/* Matrix canvas: sized to the container, never scrolls sideways */}
      <div ref={matrixRef} className="w-full max-w-full pb-1">
        <div>
          {/* Month headers, each positioned over its first week column */}
          <div className="relative mb-1 ml-10 h-4 text-caption font-mono text-muted">
            {monthLabels.map((m, idx) => (
              <span
                key={idx}
                className="absolute top-0 whitespace-nowrap"
                style={{ left: `${m.colIndex * 0.9375}rem` }}
              >
                {m.label}
              </span>
            ))}
          </div>

          {/* Grid Canvas with Day of Week Axis */}
          <div className="flex items-start gap-2">
            {/* Day of Week Labels (Mon, Wed, Fri) aligned to their real rows */}
            <div className="relative h-[6.375rem] w-8 shrink-0 text-micro font-mono text-muted select-none">
              {[
                { label: 'Mon', row: 1 },
                { label: 'Wed', row: 3 },
                { label: 'Fri', row: 5 },
              ].map((d) => (
                <span
                  key={d.label}
                  className="absolute left-0 flex h-3 items-center leading-none"
                  style={{ top: `${d.row * 0.9375}rem` }}
                >
                  {d.label}
                </span>
              ))}
            </div>

            {/* Matrix Columns */}
            <div className="relative flex gap-[0.1875rem] flex-1">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-[0.1875rem]">
                  {week.map((cell) => {
                    const isHovered = hoveredDay?.date === cell.date;
                    const countLabel =
                      cell.count === 1 ? currentTab.nounSingle : currentTab.nounPlural;
                    return (
                      <button
                        type="button"
                        key={cell.date}
                        aria-label={`${formatReadableDate(cell.date)}: ${cell.count.toLocaleString()} ${countLabel}`}
                        data-selected={isHovered ? 'true' : undefined}
                        className="analytics-heat-cell"
                        style={{
                          backgroundColor: getCellColor(cell.level),
                        }}
                        onMouseEnter={() => setHoveredDay({ date: cell.date, count: cell.count })}
                        onMouseLeave={() => setHoveredDay(null)}
                        onFocus={() => setHoveredDay({ date: cell.date, count: cell.count })}
                        onBlur={() => setHoveredDay(null)}
                      />
                    );
                  })}
                </div>
              ))}

              {/* Floating High-Precision Tooltip */}
              {hoveredDay && (
                <div className="motion-fade-in absolute top-0 right-0 z-50 pointer-events-none px-3 py-2 text-caption font-mono border border-accent bg-surface text-card-foreground shadow-2xl">
                  <div className="font-bold text-card-foreground">
                    {hoveredDay.count.toLocaleString()}{' '}
                    {hoveredDay.count === 1 ? currentTab.nounSingle : currentTab.nounPlural}
                  </div>
                  <div className="text-micro text-muted mt-0.5">
                    {formatReadableDate(hoveredDay.date)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Footer & Legend */}
      <div className="flex flex-wrap items-center justify-end text-caption font-mono text-muted pt-2">
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          {[0, 1, 2, 3, 4].map((lvl) => (
            <div
              key={lvl}
              className="w-[0.625rem] h-[0.625rem]"
              style={{
                backgroundColor: getCellColor(lvl),
              }}
            />
          ))}
          <span>More</span>
        </div>
      </div>
    </div>
  );
}

export default ContributionHeatmap;
