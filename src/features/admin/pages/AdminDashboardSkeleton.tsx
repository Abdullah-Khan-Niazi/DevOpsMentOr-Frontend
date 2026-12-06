import { NotionPageSkeleton } from '@/shared/components';

/** Loading shape of the platform dashboard (Notion layout: header, six stats, sections). */
export function AdminDashboardSkeleton() {
  return <NotionPageSkeleton label="Loading platform dashboard" stats={6} sections={4} />;
}
