import { PageSkeleton, Skeleton, SkeletonCircle } from '@/shared/components';

/** Moderation queue rows (header and status tabs above stay live). */
export function AdminReportsSkeleton({ label = 'Loading reports' }: { label?: string }) {
  return (
    <PageSkeleton label={label}>
      <div className="w-full">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-3 py-3">
            <div className="w-1/2 space-y-1.5">
              <Skeleton className="h-4 w-40 rounded-xs" />
              <Skeleton className="h-3 w-full max-w-sm rounded-xs" />
            </div>
            <Skeleton className="hidden h-4 w-24 rounded-xs md:block" />
            <Skeleton className="hidden h-4 w-20 rounded-xs sm:block" />
            <div className="flex gap-1">
              <SkeletonCircle size={28} />
              <SkeletonCircle size={28} />
            </div>
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
