import { useState, type CSSProperties } from 'react';
import { EmptyState } from '@/shared/components';
import '../styles/analytics-admin.css';

export interface PixelatedBarPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

interface PixelatedBarChartProps {
  data: PixelatedBarPoint[];
  height?: number;
  segments?: number;
  color?: string;
  secondaryColor?: string;
  emptySegmentColor?: string;
}

/** The chart heading already names the timezone, so the axis drops a repeated " PKT" suffix. */
function shortAxisLabel(label: string): string {
  return label.replace(/\s+PKT$/, '');
}

export function PixelatedBarChart({
  data,
  height = 220,
  segments = 14,
  color = 'var(--color-accent-500)',
  secondaryColor = 'var(--color-text-primary)',
  emptySegmentColor = 'var(--color-border-subtle)',
}: PixelatedBarChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return <EmptyState title="No activity recorded for this period" />;
  }

  const maxAxisLen = Math.max(...data.map((d) => shortAxisLabel(d.label).length));
  const maxValue = Math.max(
    ...data.map((d) => (d.secondaryValue ? d.value + d.secondaryValue : d.value)),
    1,
  );

  return (
    <div
      className="flex flex-col justify-end w-full min-w-0 max-w-full overflow-hidden"
      style={{ height }}
    >
      {/* Chart Canvas */}
      <div className="relative flex items-end justify-between gap-0.5 sm:gap-2 flex-1 pb-2 w-full min-w-0">
        {data.map((point, idx) => {
          const totalVal = point.secondaryValue ? point.value + point.secondaryValue : point.value;
          const filledTotalSegments = Math.round((totalVal / maxValue) * segments);
          const filledPrimarySegments = Math.round((point.value / maxValue) * segments);
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={`${point.label}-${idx}`}
              className="relative flex flex-col items-center flex-1 min-w-0 h-full justify-end"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {/* Floating Tooltip */}
              {isHovered && (
                <div className="motion-fade-in absolute bottom-full mb-2 z-50 pointer-events-none px-2 py-1 text-caption font-mono border border-border bg-surface text-card-foreground shadow-md whitespace-nowrap">
                  <p className="font-semibold">{point.label}</p>
                  <p style={{ color }}>Value: {point.value.toLocaleString()}</p>
                  {point.secondaryValue !== undefined && (
                    <p style={{ color: secondaryColor }}>
                      Secondary: {point.secondaryValue.toLocaleString()}
                    </p>
                  )}
                </div>
              )}

              {/* Stacked Vertical Segment Blocks */}
              <div className="analytics-pixel-stack flex flex-col-reverse gap-[0.125rem] w-full max-w-[1.25rem]">
                {Array.from({ length: segments }).map((_, segIdx) => {
                  const isPrimaryFilled = segIdx < filledPrimarySegments;
                  const isTotalFilled = segIdx < filledTotalSegments;

                  let bg = emptySegmentColor;
                  if (isPrimaryFilled) {
                    bg = color;
                  } else if (isTotalFilled) {
                    bg = secondaryColor;
                  }

                  return (
                    <div
                      key={segIdx}
                      className="analytics-pixel-segment w-full h-[0.375rem]"
                      style={{
                        backgroundColor: bg,
                        opacity: isTotalFilled ? (isHovered ? 1 : 0.9) : 0.35,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Monospace X-Axis Labels: positioned over their bar, edge labels pinned inside the chart. */}
      <div className="relative mt-2 h-4 w-full min-w-0 text-micro font-mono text-muted">
        {data.map((point, idx) => {
          const axisLabel = shortAxisLabel(point.label);
          // Thin the axis at every width so labels never truncate: about 12 labels on wide
          // screens and 4 on phones, always including the first and last bar.
          // Long labels ("11 PM", "Sat 12/6") need more room, so they get fewer ticks.
          const maxWide = maxAxisLen >= 6 ? 8 : 12;
          const step = data.length <= maxWide ? 1 : Math.ceil(data.length / maxWide);
          const mobileStep = data.length <= 4 ? 1 : Math.ceil(data.length / 4);
          const isFirst = idx === 0;
          const isLast = idx === data.length - 1;
          const isEdge = isFirst || isLast;
          const showWide = isEdge || (idx % step === 0 && data.length - 1 - idx >= step);
          const showMobile =
            isEdge || (idx % mobileStep === 0 && data.length - 1 - idx >= mobileStep);
          if (!showWide && !showMobile) return null;
          const style: CSSProperties = isFirst
            ? { left: 0 }
            : isLast
              ? { right: 0 }
              : { left: `${((idx + 0.5) / data.length) * 100}%`, transform: 'translateX(-50%)' };
          return (
            <span
              key={`${point.label}-lbl-${idx}`}
              style={style}
              className={`absolute top-0 whitespace-nowrap ${
                hoveredIdx === idx ? 'font-semibold text-card-foreground' : ''
              } ${showMobile ? 'block' : 'hidden'} ${showWide ? 'sm:block' : 'sm:hidden'}`}
            >
              {axisLabel}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default PixelatedBarChart;
