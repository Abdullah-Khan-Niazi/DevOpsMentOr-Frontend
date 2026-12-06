import { PageSkeleton, Skeleton } from '@/shared/components';

/** Login history skeleton: header and grid rows (no card). */
export function LoginHistorySkeleton() {
  return (
    <PageSkeleton label="Loading login history">
      <Skeleton className="h-8 w-48 rounded-md" />
      <div className="w-full">
        {Array.from({ length: 8 }, (_, r) => (
          <div key={r} className="flex items-center justify-between gap-4 px-3 py-3">
            <Skeleton className="h-4 w-40 rounded-xs" />
            <Skeleton className="hidden h-4 w-16 rounded-xs sm:block" />
            <Skeleton className="h-4 w-16 rounded-xs" />
            <Skeleton className="hidden h-4 w-24 rounded-xs md:block" />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
