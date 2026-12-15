import '../styles/notifications.css';
import { Clamp, EmptyState, ErrorState, LoadingState, NotionTitle } from '@/shared/components';
import { formatDate } from '@/shared/utils';
import { usePublishedAnnouncements } from '../hooks/useNotifications';
import type { AnnouncementPriority } from '../types';

// SCR-F8-03: public announcement archive. Priority is carried by text colour and a soft tint
// (`--color-warning` for high, `--color-error` for critical), never by a chip.

const PRIORITY_LABEL: Record<AnnouncementPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export function AnnouncementsPage() {
  const { data, isLoading, isError, refetch, isRefetching } = usePublishedAnnouncements();

  if (isLoading) return <LoadingState label="Loading announcements" />;

  return (
    <div className="announcements-page">
      <NotionTitle icon="megaphone" title="Announcements" />

      {isError ? (
        <ErrorState
          title="Could not load announcements"
          message="Please try again later."
          onRetry={() => void refetch()}
          retrying={isRefetching}
        />
      ) : data && data.length > 0 ? (
        <ul className="announcements-page__list stagger">
          {data.map((announcement) => (
            <li
              key={announcement.announcementId}
              className="announcements-page__item"
              data-priority={announcement.priority}
            >
              <div className="announcements-page__card-head">
                <h2 className="announcements-page__title ugc">{announcement.title}</h2>
                <span
                  className="announcements-page__priority"
                  data-priority={announcement.priority}
                >
                  {PRIORITY_LABEL[announcement.priority]}
                </span>
              </div>
              <Clamp lines={4} className="announcements-page__content prose">
                {announcement.content}
              </Clamp>
              <p className="announcements-page__meta tnum">
                {announcement.publishedAt ? formatDate(announcement.publishedAt) : null}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No announcements yet." icon="megaphone" />
      )}
    </div>
  );
}

export default AnnouncementsPage;
