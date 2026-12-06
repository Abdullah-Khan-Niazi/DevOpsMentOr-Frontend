import { BlockSkeleton } from '@/shared/components';

/** Table-shaped loading rows for the events list and the attendee roster (no card shell). */
export function AdminEventsSkeleton() {
  return <BlockSkeleton rows={5} />;
}
