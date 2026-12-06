import { PageSkeleton, Skeleton } from '@/shared/components';

/** Announcement list rows (the header and form above stay live). */
export function AdminAnnouncementsSkeleton() {
  return (
    <PageSkeleton label="Loading announcements">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-44 rounded-sm" />
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 px-3 py-3">
            <div className="w-1/2 space-y-1.5">
              <Skeleton className="h-4 w-48 rounded-xs" />
              <Skeleton className="h-3 w-full max-w-sm rounded-xs" />
            </div>
            <Skeleton className="hidden h-4 w-16 rounded-xs md:block" />
            <Skeleton className="h-4 w-20 rounded-xs" />
            <Skeleton className="h-7 w-16 rounded-full" />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
