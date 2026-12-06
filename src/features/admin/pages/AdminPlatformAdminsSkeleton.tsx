import { PageSkeleton, Skeleton } from '@/shared/components';
import { InvitationStatusTableSkeleton } from '../components/InvitationStatusTable';

export function AdminPlatformAdminsSkeleton() {
  return (
    <PageSkeleton label="Loading platform administrators">
      <Skeleton className="h-8 w-72 rounded-md" />
      <div className="space-y-5 rounded-md bg-card p-6 shadow-sm">
        <Skeleton className="h-6 w-56 rounded-sm" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Skeleton className="h-10 w-full rounded-sm" />
          <Skeleton className="h-10 w-full rounded-sm" />
        </div>
        <Skeleton className="h-9 w-36 rounded-md" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-48 rounded-sm" />
        <InvitationStatusTableSkeleton />
      </div>
    </PageSkeleton>
  );
}
