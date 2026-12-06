import { PageSkeleton, Skeleton, SkeletonCircle } from '@/shared/components';

/** File library rows (header and upload toolbar above stay live). */
export function AdminFilesSkeleton() {
  return (
    <PageSkeleton label="Loading files">
      <div className="w-full">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-3 py-3">
            <div className="w-1/3 space-y-1.5">
              <Skeleton className="h-4 w-56 max-w-full rounded-xs" />
              <Skeleton className="h-3 w-24 rounded-xs" />
            </div>
            <Skeleton className="hidden h-4 w-16 rounded-xs sm:block" />
            <Skeleton className="hidden h-4 w-16 rounded-xs md:block" />
            <Skeleton className="hidden h-4 w-20 rounded-xs lg:block" />
            <SkeletonCircle size={28} />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
