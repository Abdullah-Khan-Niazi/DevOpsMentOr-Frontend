import { NotionPageSkeleton } from '@/shared/components';

/** Loading shape of platform analytics (Notion layout: header, seven stats, sections). */
export function AdminAnalyticsSkeleton() {
  return <NotionPageSkeleton label="Loading platform analytics" stats={7} sections={5} />;
}
