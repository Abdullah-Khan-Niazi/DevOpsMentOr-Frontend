import { PageSkeleton, Skeleton } from '@/shared/components';

const CARD_CLASS = 'rounded-lg border border-paper-line bg-pearl-100 p-5 shadow-xs';

/** Six KPI tiles (XP, total XP, rank, streak, badges, lessons). */
export function DashboardMetricsSkeleton() {
  return (
    <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" aria-hidden="true">
      {Array.from({ length: 6 }, (_, index) => (
        <div
          key={index}
          className="flex min-w-0 items-center gap-3 rounded-lg border border-paper-line bg-pearl-100 px-4 py-3 shadow-xs"
        >
          <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-14 rounded-xs" />
            <Skeleton className="h-3 w-20 rounded-xs" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Continue learning card: art tile, lesson title, module line, progress bar, action and notch buttons. */
export function DashboardContinueSkeleton() {
  return (
    <section className="space-y-3" aria-hidden="true">
      <Skeleton className="h-5 w-40 rounded-xs" />
      <div className="relative rounded-lg border border-paper-line bg-pearl-100 p-5 shadow-xs">
        <div className="absolute right-3 top-3 flex gap-2">
          <Skeleton variant="circular" className="size-9" />
          <Skeleton variant="circular" className="size-9" />
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Skeleton className="h-32 w-full shrink-0 rounded-md sm:w-44" />
          <div className="min-w-0 flex-1 space-y-2.5 sm:pr-24">
            <Skeleton className="h-6 w-3/4 rounded-sm" />
            <Skeleton className="h-3.5 w-32 rounded-xs" />
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="min-w-[11rem] max-w-xs flex-1 space-y-1.5">
                <Skeleton className="h-3 w-20 rounded-xs" />
                <Skeleton className="h-2 w-full rounded-full" />
              </div>
              <Skeleton className="h-10 w-40 shrink-0 rounded-md" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Courses grid: header with filter switcher, four course cards with art and progress, and the see-all button. */
export function DashboardCoursesSkeleton() {
  return (
    <section className="space-y-4" aria-hidden="true">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <Skeleton className="h-5 w-24 rounded-xs" />
        <Skeleton className="h-9 w-64 max-w-full rounded-md" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="flex items-stretch justify-between gap-3 rounded-lg border border-paper-line bg-pearl-100 p-4 shadow-xs"
          >
            <div className="min-w-0 flex-1 space-y-4">
              <div className="space-y-1.5">
                <Skeleton className="h-5 w-3/4 rounded-sm" />
                <Skeleton className="h-3 w-24 rounded-xs" />
              </div>
              <Skeleton className="h-1.5 w-full rounded-full" />
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3 w-20 rounded-xs" />
                <Skeleton className="h-3 w-8 rounded-xs" />
              </div>
            </div>
            <Skeleton className="size-20 shrink-0 self-center rounded-md" />
          </div>
        ))}
      </div>
      <Skeleton className="h-10 w-full rounded-md" />
    </section>
  );
}

/** Streak card: streak count header, 7-day tracker row, course progress bars and link. */
export function DashboardStreakSkeleton() {
  return (
    <div className={`${CARD_CLASS} space-y-5`} aria-hidden="true">
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28 rounded-xs" />
          <Skeleton className="h-6 w-20 rounded-xs" />
        </div>
        <Skeleton className="h-8 w-14 rounded-xs" />
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 7 }, (_, index) => (
          <div key={index} className="flex flex-col items-center gap-1">
            <Skeleton variant="circular" className="h-9 w-9" />
          </div>
        ))}
      </div>
      <div className="space-y-3">
        {Array.from({ length: 2 }, (_, index) => (
          <div key={index} className="space-y-1.5">
            <div className="flex justify-between">
              <Skeleton className="h-3 w-32 rounded-xs" />
              <Skeleton className="h-3 w-8 rounded-xs" />
            </div>
            <Skeleton className="h-1.5 w-full rounded-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-3.5 w-28 rounded-xs" />
    </div>
  );
}

/** AI mentor card: title and copy with the orb, then the ask button. */
export function DashboardMentorSkeleton() {
  return (
    <div className="space-y-4 rounded-lg bg-ink-soft p-5 shadow-md" aria-hidden="true">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-5 w-24 rounded-sm" />
          <Skeleton className="h-3.5 w-full rounded-xs" />
          <Skeleton className="h-3.5 w-3/4 rounded-xs" />
        </div>
        <Skeleton variant="circular" className="size-16 shrink-0" />
      </div>
      <Skeleton className="h-9 w-36 rounded-md" />
    </div>
  );
}

/** Learner dashboard: greeting and metrics row, then the two-column grid the page renders. */
export function DashboardPageSkeleton() {
  return (
    <PageSkeleton label="Loading your dashboard">
      <div className="flex flex-col gap-6 pb-2">
        <Skeleton className="h-9 w-72 max-w-full rounded-md" />
        <DashboardMetricsSkeleton />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-8">
          <DashboardContinueSkeleton />
          <DashboardCoursesSkeleton />
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-4">
          <DashboardStreakSkeleton />
          <DashboardMentorSkeleton />
        </div>
      </div>
    </PageSkeleton>
  );
}

/** Platform stats dashboard (users without progress access): four stat cards. */
export function DashboardStatsSkeleton() {
  return (
    <PageSkeleton label="Loading your dashboard">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="space-y-3 rounded-lg border border-border bg-card p-4">
            <Skeleton className="h-4 w-24 rounded-xs" />
            <Skeleton className="h-8 w-16 rounded-sm" />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
