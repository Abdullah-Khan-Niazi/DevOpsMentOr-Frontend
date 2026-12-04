import type { ModuleAverageDto } from '../types';
import { ProgressBar } from '@/shared/components/ProgressBar';

interface ModuleProgressSummaryRowProps {
  modules: ModuleAverageDto[];
  isLoading: boolean;
}

/** SCR-F5-03: class-level average per module (module name, avg % for class). */
export function ModuleProgressSummaryRow({ modules, isLoading }: ModuleProgressSummaryRowProps) {
  if (isLoading) {
    return (
      <div className="space-y-3 rounded-md border border-border bg-card p-5">
        <div className="h-4 w-1/3 rounded-sm bg-border" />
        <div className="h-2 w-full rounded-sm bg-border" />
        <div className="h-2 w-3/4 rounded-sm bg-border" />
      </div>
    );
  }

  if (modules.length === 0) {
    return (
      <div className="rounded-md border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-card-foreground">Module averages</h2>
        <p className="mt-2 text-sm text-muted-foreground">No module data available yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-border bg-card p-5">
      <h2 className="text-sm font-semibold text-card-foreground">Module averages</h2>
      <ul className="enter-stagger mt-4 space-y-4">
        {modules.map((module) => (
          <li key={module.moduleId}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <span className="truncate text-sm font-medium text-card-foreground">
                {module.moduleTitle}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {module.averageProgressPercentage}% class average
              </span>
            </div>
            <ProgressBar
              value={module.averageProgressPercentage}
              label={`${module.moduleTitle} class average`}
              size="sm"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ModuleProgressSummaryRow;
