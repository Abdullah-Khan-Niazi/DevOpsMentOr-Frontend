import { PageSkeleton, Skeleton } from '@/shared/components';

/** Seasons tab: toolbar, then the catalog table (the hub owns the title; the FAB owns the action). */
export function AdminSeasonsSkeleton() {
  return (
    <PageSkeleton label="Loading seasons">
      <div className="flex w-full items-center gap-2">
        <Skeleton className="h-8 min-w-0 flex-1 rounded-sm" />
        <Skeleton className="h-8 w-32 rounded-sm" />
      </div>
      <div className="space-y-3 px-3">
        <div className="flex items-center justify-between gap-4 py-2">
          <Skeleton className="h-3 w-40 rounded-xs" />
          <Skeleton className="h-3 w-16 rounded-xs" />
          <Skeleton className="h-3 w-24 rounded-xs" />
          <Skeleton className="h-3 w-24 rounded-xs" />
          <Skeleton className="h-3 w-20 rounded-xs" />
          <Skeleton className="h-3 w-24 rounded-xs" />
        </div>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 py-2">
            <Skeleton className="h-4 w-40 rounded-xs" />
            <Skeleton className="h-4 w-16 rounded-xs" />
            <Skeleton className="h-4 w-24 rounded-xs" />
            <Skeleton className="h-4 w-24 rounded-xs" />
            <Skeleton className="h-4 w-20 rounded-xs" />
            <Skeleton className="h-4 w-24 rounded-xs" />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
