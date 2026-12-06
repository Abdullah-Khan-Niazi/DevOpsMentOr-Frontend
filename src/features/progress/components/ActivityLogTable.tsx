import { ACTIVITY_LABELS, formatDateTime } from './activityFormat';
import type { ActivityLogDto } from '../types';
import { DataTable, EmptyState, Skeleton, type DataTableColumn } from '@/shared/components';

interface ActivityLogTableProps {
  items: ActivityLogDto[];
  isLoading: boolean;
}

function eventLabel(item: ActivityLogDto): string {
  return ACTIVITY_LABELS[item.activityType] ?? item.activityType;
}

const columns: DataTableColumn<ActivityLogDto>[] = [
  {
    id: 'event',
    header: 'Event',
    sortValue: (item) => eventLabel(item).toLowerCase(),
    render: eventLabel,
  },
  {
    id: 'when',
    header: 'When',
    align: 'end',
    nowrap: true,
    muted: true,
    className: 'font-mono text-xs',
    sortValue: (item) => new Date(item.createdAt).getTime(),
    render: (item) => formatDateTime(item.createdAt),
  },
];

/** SCR-F5-05: activity history grid with column sorting (the caller pages it). */
export function ActivityLogTable({ items, isLoading }: ActivityLogTableProps) {
  if (isLoading) {
    return (
      <div className="w-full" role="status" aria-label="Loading activity log">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="flex items-center justify-between gap-4 px-3 py-3">
            <Skeleton className="h-3 w-1/2 rounded-xs" />
            <Skeleton className="h-3 w-24 rounded-xs" />
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return <EmptyState title="No activity recorded yet" icon="history" />;
  }

  return (
    <DataTable label="Activity log" rows={items} rowKey={(item) => item.logId} columns={columns} />
  );
}

export default ActivityLogTable;
