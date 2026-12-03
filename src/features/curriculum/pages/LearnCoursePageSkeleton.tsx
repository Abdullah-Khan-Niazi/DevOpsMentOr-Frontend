import { Skeleton, SkeletonText } from '@/shared/components/Skeleton';

/** Course detail placeholder: hero banner, left 8-col modules, right 4-col sticky resources & instructor. */
export function LearnCoursePageSkeleton() {
  return (
    <div className="page-skeleton" role="status" aria-label="Loading course" aria-busy="true">
      <div className="rounded-xl bg-ink-soft/15 p-6 sm:p-8 space-y-4">
        <Skeleton className="h-4 w-24 rounded-xs" />
        <Skeleton className="h-8 w-80 max-w-full rounded-md" />
        <div className="flex flex-wrap items-center gap-4">
          <Skeleton className="h-10 w-36 rounded-md" />
          <Skeleton className="h-4 w-48 rounded-xs" />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-xl border border-paper-line bg-pearl-100 p-6 space-y-3">
            <Skeleton className="h-5 w-40 rounded-xs" />
            <SkeletonText lines={3} widths={['92%', '88%', '76%']} />
          </div>
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="rounded-xl border border-paper-line bg-pearl-100 p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-6 w-56 rounded-sm" />
                <Skeleton className="h-2 w-28 rounded-full" />
              </div>
              <Skeleton className="h-4 w-full rounded-xs" />
              <div className="flex items-center justify-between pt-1">
                <Skeleton className="h-7 w-32 rounded-md" />
                <Skeleton className="h-8 w-28 rounded-md" />
              </div>
            </div>
          ))}
        </div>

        <div className="space-y-5 lg:col-span-4">
          <div className="rounded-lg border border-paper-line bg-pearl-100 p-5 space-y-3">
            <Skeleton className="h-5 w-28 rounded-xs" />
            <Skeleton className="h-12 w-full rounded-md" />
            <Skeleton className="h-12 w-full rounded-md" />
          </div>
          <div className="rounded-lg border border-paper-line bg-pearl-100 p-5 space-y-3">
            <Skeleton className="h-5 w-28 rounded-xs" />
            <div className="flex items-center gap-3">
              <Skeleton variant="circular" className="size-11 shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32 rounded-xs" />
                <Skeleton className="h-3 w-20 rounded-xs" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LearnCoursePageSkeleton;
