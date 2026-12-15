import type { ModuleProgressSummary } from '../types';
import { Truncate } from '@/shared/components';
import { ProgressBar } from '@/shared/components/ProgressBar';

interface ModuleProgressListProps {
  modules: ModuleProgressSummary[];
  isLoading: boolean;
}

/** SCR-F5-01 widget: one mini progress bar per module (ordered). */
export function ModuleProgressList({ modules, isLoading }: ModuleProgressListProps) {
  if (isLoading) {
    return (
      <div className="space-y-4 rounded-md border border-border bg-card p-5">
        <div className="h-4 w-1/3 rounded-sm bg-border" />
        <div className="h-2 w-full rounded-sm bg-border" />
        <div className="h-2 w-3/4 rounded-sm bg-border" />
        <div className="h-2 w-1/2 rounded-sm bg-border" />
      </div>
    );
  }

  if (modules.length === 0) {
    return (
      <div className="rounded-md border border-border bg-card p-5">
        <h2 className="text-sm font-semibold text-card-foreground">Module progress</h2>
        <p className="mt-2 text-sm text-muted-foreground">No modules published yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-md border border-border bg-card p-5">
      <h2 className="text-sm font-semibold text-card-foreground">Module progress</h2>
      <ul className="enter-stagger mt-4 space-y-4">
        {modules.map((module) => (
          <li key={module.moduleId}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3">
              <Truncate className="text-sm font-medium text-card-foreground">
                {module.moduleTitle}
              </Truncate>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {module.completedLessons}/{module.totalLessons}
              </span>
            </div>
            <ProgressBar
              value={module.progressPercentage}
              label={`${module.moduleTitle} progress`}
              size="sm"
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ModuleProgressList;
