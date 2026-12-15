import { useState } from 'react';
import { EmptyState } from '@/shared/components';
import '../styles/analytics-admin.css';

export interface HatchedPieItem {
  label: string;
  value: number;
  percentage?: number;
}

interface HatchedPieChartProps {
  data: HatchedPieItem[];
  size?: number;
  headlineValue?: string | number;
  headlineSubtext?: string;
  headlineGrowth?: string;
  className?: string;
}

/** Solid theme-token fills (ink ramp on the page surface); the legend and hover tell slices apart. */
const SLICE_FILLS = [
  'var(--ink)',
  'color-mix(in srgb, var(--ink) 72%, transparent)',
  'color-mix(in srgb, var(--ink) 50%, transparent)',
  'color-mix(in srgb, var(--ink) 34%, transparent)',
  'color-mix(in srgb, var(--ink) 22%, transparent)',
  'color-mix(in srgb, var(--ink) 12%, transparent)',
];

export function HatchedPieChart({
  data,
  size = 200,
  headlineValue,
  headlineSubtext,
  headlineGrowth,
  className = '',
}: HatchedPieChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const total = data.reduce((sum, item) => sum + (item.value || 0), 0);

  if (!data || data.length === 0 || total === 0) {
    return (
      <div className={`flex flex-col gap-3 ${className}`}>
        {headlineValue && (
          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold font-mono tnum tracking-tight text-card-foreground">
                {headlineValue}
              </span>
              {headlineGrowth && (
                <span className="text-xs font-mono text-success">{headlineGrowth}</span>
              )}
            </div>
            {headlineSubtext && <p className="text-xs text-muted mt-0.5">{headlineSubtext}</p>}
          </div>
        )}
        <EmptyState title="No segmentation data recorded" />
      </div>
    );
  }

  // Pre-calculate angles and percentages
  const slices: Array<{
    item: HatchedPieItem;
    percentage: number;
    startAngle: number;
    endAngle: number;
    fill: string;
    path: string;
    isFullCircle: boolean;
  }> = [];

  const cx = 100;
  const cy = 100;
  const r = 85;
  let currentAngle = -Math.PI / 2; // Start at 12 o'clock

  data.forEach((item, idx) => {
    const val = item.value || 0;
    const pct = item.percentage ?? Math.round((val / total) * 1000) / 10;
    const angleDelta = (val / total) * (2 * Math.PI);
    const startAngle = currentAngle;
    const endAngle = currentAngle + angleDelta;
    currentAngle = endAngle;

    const fill = SLICE_FILLS[idx % SLICE_FILLS.length]!;
    const isFullCircle = angleDelta >= 2 * Math.PI - 0.001;

    let path = '';
    if (!isFullCircle) {
      const x0 = cx + r * Math.cos(startAngle);
      const y0 = cy + r * Math.sin(startAngle);
      const x1 = cx + r * Math.cos(endAngle);
      const y1 = cy + r * Math.sin(endAngle);
      const largeArc = angleDelta > Math.PI ? 1 : 0;
      path = `M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${largeArc} 1 ${x1} ${y1} Z`;
    }

    slices.push({
      item,
      percentage: pct,
      startAngle,
      endAngle,
      fill,
      path,
      isFullCircle,
    });
  });

  return (
    <div className={`flex flex-col gap-4 w-full ${className}`}>
      {/* Top Headline Section (matching Image 2) */}
      {(headlineValue || headlineSubtext) && (
        <div className="flex items-start justify-between">
          <div>
            {headlineValue && (
              <span className="text-2xl font-bold font-mono tnum tracking-tight text-card-foreground">
                {headlineValue}
              </span>
            )}
            {headlineSubtext && <p className="text-xs text-muted mt-0.5">{headlineSubtext}</p>}
          </div>
          {headlineGrowth && (
            <span className="text-xs font-mono font-medium text-success">{headlineGrowth}</span>
          )}
        </div>
      )}

      {/* Main Visualization Canvas: SVG Pie on Left, Tabular Legend on Right */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-6 w-full min-w-0 max-w-full overflow-hidden">
        {/* SVG Circular Pie Canvas */}
        <div className="relative shrink-0 overflow-hidden" style={{ width: size, height: size }}>
          <svg
            viewBox="0 0 200 200"
            className="w-full h-full overflow-hidden"
            role="img"
            aria-label="Subscription tier distribution"
          >
            {/* Render Pie Slices */}
            {slices.map((slice, idx) => {
              const isHovered = hoveredIdx === idx;
              if (slice.isFullCircle) {
                return (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={slice.fill}
                    stroke="var(--color-bg-raised)"
                    strokeWidth="2"
                    className="text-card-foreground"
                  />
                );
              }

              return (
                <path
                  key={idx}
                  d={slice.path}
                  fill={slice.fill}
                  stroke="var(--color-bg-raised)"
                  strokeWidth="2.5"
                  className={`analytics-pie-slice ${
                    isHovered ? 'filter brightness-125 stroke-accent' : ''
                  }`}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                />
              );
            })}

            {/* Center Pin or Inner Ring if needed */}
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="var(--color-border-default)"
              strokeWidth="1"
              pointerEvents="none"
            />
          </svg>
        </div>

        {/* Legend Stack (matching Image 2) */}
        <ul className="flex flex-col gap-2.5 w-full flex-1">
          {slices.map((slice, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <li
                key={slice.item.label}
                tabIndex={0}
                data-selected={isHovered ? 'true' : undefined}
                className={`state-layer analytics-pie-legend__item flex items-center justify-between gap-3 text-xs font-mono py-1 px-1.5 rounded-sm border ${
                  isHovered ? 'border-accent text-card-foreground' : 'border-transparent text-muted'
                }`}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx(null)}
              >
                {/* Colour swatch */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="size-3.5 shrink-0 rounded-sm"
                    style={{ background: slice.fill }}
                  />
                  <span className="truncate text-card-foreground font-medium">
                    {slice.item.label}
                  </span>
                </div>

                {/* Percentage & Count Numbers */}
                <div className="flex items-center gap-3 shrink-0 ml-auto">
                  <span className="text-muted text-caption">{slice.percentage}%</span>
                  <span className="font-bold text-card-foreground text-xs min-w-[2.25rem] text-right">
                    {slice.item.value.toLocaleString()}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

export default HatchedPieChart;
