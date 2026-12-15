import { EmptyState } from '@/shared/components';

export interface FunnelStageItem {
  stage: string;
  count: number;
  percentage?: number;
}

interface FluidFunnelChartProps {
  stages: FunnelStageItem[];
  headlineValue?: string | number;
  headlineSubtext?: string;
  headlineGrowth?: string;
  className?: string;
}

export function FluidFunnelChart({
  stages,
  headlineValue,
  headlineSubtext,
  headlineGrowth,
  className = '',
}: FluidFunnelChartProps) {
  if (!stages || stages.length === 0) {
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
        <EmptyState title="No funnel data recorded" />
      </div>
    );
  }

  const baseCount = Math.max(stages[0]?.count ?? 1, 1);
  const finalStage = stages[stages.length - 1];
  const overallRate =
    headlineValue ?? `${Math.round(((finalStage?.count ?? 0) / baseCount) * 1000) / 10}%`;

  // A bare percentage is meaningless, so say what it measures unless the caller provides copy.
  const rateCaption =
    headlineSubtext ??
    (stages.length > 1 && stages[0] && finalStage
      ? `of ${stages[0].stage.toLowerCase()} reach ${finalStage.stage.toLowerCase()}`
      : undefined);

  // SVG coordinate dimensions
  const totalWidth = 640;
  const centerY = 110;
  const stageWidth = totalWidth / stages.length;
  const columns = { gridTemplateColumns: `repeat(${stages.length}, minmax(0, 1fr))` };

  // Compute half-height for each stage (clamped between 14px and 72px)
  const maxHalfHeight = 72;
  const minHalfHeight = 16;
  const halfHeights = stages.map((s) => {
    const pct = s.percentage ?? Math.round((s.count / baseCount) * 100);
    // Non-linear scaling so small tail stages remain clearly visible
    const ratio = Math.pow(Math.max(pct, 2) / 100, 0.6);
    return Math.max(minHalfHeight, Math.round(ratio * maxHalfHeight));
  });

  // Build outer ribbon path (translucent backdrop band)
  let outerPath = '';
  // Top boundary of outer ribbon
  stages.forEach((_, idx) => {
    const xStart = idx * stageWidth;
    const xEnd = (idx + 1) * stageWidth;
    const h = halfHeights[idx]! + 12; // 12px outer margin
    const yTop = centerY - h;

    if (idx === 0) {
      outerPath += `M ${xStart} ${yTop} `;
    }

    if (idx < stages.length - 1) {
      const nextH = halfHeights[idx + 1]! + 12;
      const nextYTop = centerY - nextH;
      const xMid = (xEnd + (idx + 1) * stageWidth) / 2;
      outerPath += `L ${xEnd} ${yTop} C ${xMid} ${yTop}, ${xMid} ${nextYTop}, ${(idx + 1) * stageWidth} ${nextYTop} `;
    } else {
      outerPath += `L ${xEnd} ${yTop} `;
    }
  });

  // Right edge
  const lastOuterH = halfHeights[stages.length - 1]! + 12;
  outerPath += `L ${totalWidth} ${centerY + lastOuterH} `;

  // Bottom boundary of outer ribbon (reverse order)
  for (let idx = stages.length - 1; idx >= 0; idx--) {
    const xStart = idx * stageWidth;
    const xEnd = (idx + 1) * stageWidth;
    const h = halfHeights[idx]! + 12;
    const yBot = centerY + h;

    outerPath += `L ${xEnd} ${yBot} `;
    if (idx > 0) {
      const prevH = halfHeights[idx - 1]! + 12;
      const prevYBot = centerY + prevH;
      const xMid = (xStart + idx * stageWidth) / 2;
      outerPath += `C ${xMid} ${yBot}, ${xMid} ${prevYBot}, ${xStart} ${prevYBot} `;
    } else {
      outerPath += `L ${xStart} ${yBot} `;
    }
  }
  outerPath += 'Z';

  // Build inner core ribbon path
  let innerPath = '';
  stages.forEach((_, idx) => {
    const xStart = idx * stageWidth;
    const xEnd = (idx + 1) * stageWidth;
    const h = halfHeights[idx]!;
    const yTop = centerY - h;

    if (idx === 0) {
      innerPath += `M ${xStart} ${yTop} `;
    }

    if (idx < stages.length - 1) {
      const nextH = halfHeights[idx + 1]!;
      const nextYTop = centerY - nextH;
      const xMid = (xEnd + (idx + 1) * stageWidth) / 2;
      innerPath += `L ${xEnd} ${yTop} C ${xMid} ${yTop}, ${xMid} ${nextYTop}, ${(idx + 1) * stageWidth} ${nextYTop} `;
    } else {
      innerPath += `L ${xEnd} ${yTop} `;
    }
  });

  const lastInnerH = halfHeights[stages.length - 1]!;
  innerPath += `L ${totalWidth} ${centerY + lastInnerH} `;

  for (let idx = stages.length - 1; idx >= 0; idx--) {
    const xStart = idx * stageWidth;
    const xEnd = (idx + 1) * stageWidth;
    const h = halfHeights[idx]!;
    const yBot = centerY + h;

    innerPath += `L ${xEnd} ${yBot} `;
    if (idx > 0) {
      const prevH = halfHeights[idx - 1]!;
      const prevYBot = centerY + prevH;
      const xMid = (xStart + idx * stageWidth) / 2;
      innerPath += `C ${xMid} ${yBot}, ${xMid} ${prevYBot}, ${xStart} ${prevYBot} `;
    } else {
      innerPath += `L ${xStart} ${yBot} `;
    }
  }
  innerPath += 'Z';

  return (
    <div className={`flex flex-col gap-4 w-full ${className}`}>
      {/* Top Headline Section (matching Image 2) */}
      <div className="flex items-start justify-between">
        <div>
          <span className="text-2xl font-bold font-mono tnum tracking-tight text-card-foreground">
            {overallRate}
          </span>
          {rateCaption ? <p className="text-xs text-muted mt-0.5">{rateCaption}</p> : null}
        </div>
        {headlineGrowth && (
          <span className="text-xs font-mono font-medium text-success">{headlineGrowth}</span>
        )}
      </div>

      {/* Ribbon in SVG; every label is HTML so it stays readable (>= 12px) when the chart shrinks. */}
      <div className="flex w-full min-w-0 max-w-full flex-col gap-2">
        <div className="grid" style={columns} aria-hidden="true">
          {stages.map((stage) => (
            <span
              key={stage.stage}
              className="truncate text-center font-mono text-xs font-bold text-card-foreground"
            >
              {stage.count >= 1000
                ? `${(stage.count / 1000).toFixed(1)}K`
                : stage.count.toLocaleString()}
            </span>
          ))}
        </div>

        <div className="relative w-full min-w-0 overflow-hidden">
          <svg
            viewBox={`0 ${centerY - 84} ${totalWidth} 168`}
            className="block h-auto w-full select-none overflow-hidden"
            role="img"
            aria-label={`Conversion funnel by stage: ${stages
              .map((stage) => `${stage.stage} ${stage.count.toLocaleString()}`)
              .join(', ')}`}
          >
            <path d={outerPath} fill="currentColor" className="text-border-subtle/50 opacity-40" />
            <path d={innerPath} fill="currentColor" className="text-muted/40" />
          </svg>
          <div className="absolute inset-0 grid items-center" style={columns} aria-hidden="true">
            {stages.map((stage) => {
              const pct = stage.percentage ?? Math.round((stage.count / baseCount) * 100);
              return (
                <span
                  key={stage.stage}
                  className="text-center font-mono text-xs font-bold"
                  style={{ color: 'var(--ink)' }}
                >
                  {pct}%
                </span>
              );
            })}
          </div>
        </div>

        <div className="grid" style={columns}>
          {stages.map((stage) => (
            <span
              key={stage.stage}
              className="text-center font-mono text-xs leading-tight text-muted break-words sm:text-xs"
            >
              {stage.stage}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default FluidFunnelChart;
