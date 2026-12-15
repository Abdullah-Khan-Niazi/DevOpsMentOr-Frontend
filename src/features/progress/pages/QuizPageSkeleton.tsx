import { PageSkeleton, Skeleton, SkeletonText } from '@/shared/components/Skeleton';

export interface QuizPageSkeletonProps {
  /** `intro` mirrors the quiz landing view; `runner` mirrors the question view with its rail. */
  variant?: 'intro' | 'runner';
}

/** Quiz landing: icon + title with the primary action, the description and rules, the stats column. */
function IntroSkeletonBody() {
  return (
    <section className="flex w-full flex-col gap-8">
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="size-7 rounded-md" />
        <Skeleton className="h-8 w-64 max-w-full rounded-md" />
        <Skeleton className="ms-auto h-10 w-32 rounded-md" />
      </div>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex flex-col gap-6">
          <SkeletonText lines={3} widths={['100%', '90%', '60%']} />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-48 rounded-xs" />
            <Skeleton className="h-4 w-56 rounded-xs" />
          </div>
        </div>
        <div className="flex flex-col gap-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="flex items-center justify-between gap-4">
              <Skeleton className="h-3.5 w-24 rounded-xs" />
              <Skeleton className="h-5 w-14 rounded-xs" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Runner: title row, counter with the segmented strip, the outline and the question body. */
function RunnerSkeletonBody() {
  return (
    <section className="flex min-h-0 w-full flex-1 flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <Skeleton className="size-7 rounded-md" />
        <Skeleton className="h-8 w-64 max-w-full rounded-md" />
        <Skeleton className="ms-auto h-10 w-28 rounded-md" />
      </div>
      <div className="flex items-center gap-5">
        <Skeleton className="h-5 w-36 rounded-xs" />
        <Skeleton className="h-2 flex-1 rounded-full" />
      </div>
      <div className="grid min-h-0 flex-1 gap-10 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="hidden flex-col gap-2 lg:flex">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-8 w-full rounded-sm" />
          ))}
        </div>
        <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-6">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-3.5 w-20 rounded-xs" />
            <SkeletonText lines={2} widths={['90%', '60%']} />
          </div>
          <div className="flex flex-col gap-3">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-lg" />
            ))}
          </div>
          <div className="mt-auto flex justify-end">
            <Skeleton className="h-11 w-36 rounded-md" />
          </div>
        </div>
      </div>
    </section>
  );
}

/** Dedicated quiz skeleton: mirrors the intro or the runner layout, full width and height. */
export function QuizPageSkeleton({ variant = 'intro' }: QuizPageSkeletonProps) {
  return (
    <PageSkeleton label={variant === 'intro' ? 'Loading quiz' : 'Loading quiz questions'}>
      {variant === 'intro' ? <IntroSkeletonBody /> : <RunnerSkeletonBody />}
    </PageSkeleton>
  );
}

export default QuizPageSkeleton;
