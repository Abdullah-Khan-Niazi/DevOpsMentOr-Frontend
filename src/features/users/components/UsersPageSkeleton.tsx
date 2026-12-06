import { PageSkeleton, Skeleton } from '@/shared/components';

export function UsersPageSkeleton() {
  return (
    <PageSkeleton label="Loading users">
      <Skeleton className="h-8 w-48 rounded-md" />
      <div className="flex w-full items-center gap-2">
        <Skeleton className="h-8 min-w-0 flex-1 rounded-sm" />
        <Skeleton className="h-8 w-32 rounded-sm" />
      </div>
      <div className="w-full">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-3 py-3">
            <div className="w-1/3 space-y-1.5">
              <Skeleton className="h-4 w-36 rounded-xs" />
              <Skeleton className="h-3 w-48 rounded-xs" />
            </div>
            <Skeleton className="hidden h-4 w-24 rounded-xs md:block" />
            <Skeleton className="h-4 w-16 rounded-xs" />
          </div>
        ))}
      </div>
    </PageSkeleton>
  );
}
