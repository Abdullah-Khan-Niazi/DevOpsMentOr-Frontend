import { PageSkeleton, Skeleton, SkeletonCircle } from '@/shared/components';

/** Email template rows (the header above stays live). */
export function AdminEmailTemplatesSkeleton() {
  return (
    <PageSkeleton label="Loading email templates">
      <div className="flex w-full items-center gap-2">
        <Skeleton className="h-8 min-w-0 flex-1 rounded-sm" />
        <Skeleton className="h-8 w-32 rounded-sm" />
      </div>
      <div className="w-full">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-3 py-3">
            <div className="w-1/3 space-y-1.5">
              <Skeleton className="h-4 w-40 rounded-xs" />
              <Skeleton className="h-3 w-32 rounded-xs" />
            </div>
            <Skeleton className="hidden h-4 w-56 rounded-xs md:block" />
            <Skeleton className="hidden h-4 w-16 rounded-xs sm:block" />
            <SkeletonCircle size={28} />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
