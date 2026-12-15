import { DataTable, EmptyState, Icon, Skeleton, type DataTableColumn } from '@/shared/components';
import type { ModuleProgressSummary } from '../types';
import { ProgressBar } from '@/shared/components/ProgressBar';

interface ModuleBreakdownTableProps {
  modules: ModuleProgressSummary[];
  isLoading: boolean;
}

const columns: DataTableColumn<ModuleProgressSummary>[] = [
  {
    id: 'moduleTitle',
    header: 'Module',
    className: 'font-medium',
    sortValue: (m) => m.moduleTitle.toLowerCase(),
    render: (m) => m.moduleTitle,
  },
  {
    id: 'completed',
    header: 'Completed',
    hideBelow: 'md',
    nowrap: true,
    muted: true,
    className: 'font-mono tabular-nums',
    sortValue: (m) => m.completedLessons,
    render: (m) => `${m.completedLessons}/${m.totalLessons}`,
  },
  {
    id: 'progressPercentage',
    header: 'Progress',
    sortValue: (m) => m.progressPercentage,
    render: (m) => (
      <div className="flex items-center gap-2">
        <div className="hidden w-32 sm:block">
          <ProgressBar value={m.progressPercentage} label={`${m.moduleTitle} progress`} size="sm" />
        </div>
        <span className="shrink-0 font-mono text-xs tabular-nums text-muted">
          {m.progressPercentage}%
        </span>
      </div>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    hideBelow: 'sm',
    nowrap: true,
    className: 'font-mono text-xs',
    sortValue: (m) => (m.isCompleted ? 2 : m.completedLessons > 0 ? 1 : 0),
    render: (m) => (
      <span className="inline-flex items-center gap-1.5 text-muted">
        <Icon
          name={m.isCompleted ? 'check-circle' : 'pending'}
          size={16}
          className={m.isCompleted ? 'text-success' : 'text-muted'}
        />
        {m.isCompleted ? 'Completed' : m.completedLessons > 0 ? 'In progress' : 'Not started'}
      </span>
    ),
  },
];

/** SCR-F5-05: module-by-module completion breakdown with column sorting. */
export function ModuleBreakdownTable({ modules, isLoading }: ModuleBreakdownTableProps) {
  if (isLoading) {
    return (
      <div className="w-full" role="status" aria-label="Loading module breakdown">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex items-center justify-between gap-4 px-3 py-3">
            <Skeleton className="h-3 w-1/3 rounded-xs" />
            <Skeleton className="hidden h-3 w-10 rounded-xs md:block" />
            <Skeleton className="h-2 w-32 rounded-full" />
            <Skeleton className="hidden h-3 w-14 rounded-xs sm:block" />
          </div>
        ))}
      </div>
    );
  }

  if (modules.length === 0) {
    return <EmptyState title="No progress recorded" icon="module" />;
  }

  return (
    <DataTable
      label="Module breakdown"
      rows={modules}
      rowKey={(m) => m.moduleId}
      columns={columns}
    />
  );
}

export default ModuleBreakdownTable;
