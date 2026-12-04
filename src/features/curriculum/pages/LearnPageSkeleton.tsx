import { Skeleton } from '@/shared/components/Skeleton';

/** Learn catalog placeholder: multi-shade hero banner, topic filters, filter bar, and 3-column course grid. */
export function LearnPageSkeleton() {
  return (
    <div className="page-skeleton" role="status" aria-label="Loading courses" aria-busy="true">
      <div className="rounded-xl bg-ink-soft/15 p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex-1 space-y-3">
            <Skeleton className="h-8 w-44 rounded-md" />
            <Skeleton className="h-4 w-full max-w-xl rounded-xs" />
            <Skeleton className="h-10 w-44 rounded-md" />
          </div>
          <Skeleton variant="circular" className="hidden size-36 md:block" />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-8 w-24 rounded-md" />
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-5 w-24 rounded-xs" />
        <div className="flex flex-wrap items-center gap-3">
          <Skeleton className="h-10 w-full rounded-sm sm:w-72" />
          <Skeleton className="h-10 w-full rounded-md sm:w-72" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div
            key={index}
            className="flex h-56 flex-col justify-between rounded-lg border border-paper-line bg-pearl-100 p-5"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <Skeleton className="h-6 w-3/4 rounded-sm" />
                <Skeleton className="size-9 shrink-0 rounded-md" />
              </div>
              <Skeleton className="h-3.5 w-36 rounded-xs" />
              <Skeleton className="h-12 w-full rounded-xs" />
            </div>
            <div className="flex items-center gap-2.5">
              <Skeleton variant="circular" className="size-7 shrink-0" />
              <Skeleton className="h-3.5 w-28 rounded-xs" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default LearnPageSkeleton;
