import { EmptyState, ProgressBar } from '@/shared/components';
import '../styles/analytics-admin.css';
import type { FunnelStageDto } from '../types';

interface ConversionFunnelProps {
  stages: FunnelStageDto[];
}

export function ConversionFunnel({ stages }: ConversionFunnelProps) {
  if (!stages || stages.length === 0) {
    return <EmptyState title="No funnel data available yet" />;
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="grid gap-2 sm:grid-cols-4">
        {stages.map((stage, idx) => {
          return (
            <div
              key={stage.stage}
              className="analytics-funnel-stage relative flex flex-col justify-between p-3.5 border border-border bg-surface/50 rounded-lg hover:border-paper-line-strong hover:shadow-xs select-none"
            >
              <div className="flex items-center justify-between">
                <span className="text-micro font-mono text-muted">Step 0{idx + 1}</span>
                <span className="text-xs font-mono tnum font-bold text-accent">
                  {stage.percentage}%
                </span>
              </div>

              <div className="my-2">
                <p className="text-2xl font-bold font-mono tnum tracking-tight text-card-foreground">
                  {stage.count.toLocaleString()}
                </p>
                <p className="text-xs text-muted truncate mt-0.5">{stage.stage}</p>
              </div>

              {/* Segmented Progress Indicator Bar */}
              <ProgressBar
                size="sm"
                className="mt-1"
                value={stage.percentage}
                max={100}
                label={`${stage.stage} conversion`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ConversionFunnel;
