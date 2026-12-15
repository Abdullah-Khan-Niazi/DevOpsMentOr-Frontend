import '../styles/notifications.css';
import { useState } from 'react';
import {
  Button,
  EmptyState,
  ErrorState,
  NotionTitle,
  Pagination,
  toast,
  type ButtonStatus,
} from '@/shared/components';
import { NotificationItem } from '../components/NotificationItem';
import { NotificationInboxSkeleton } from './NotificationInboxSkeleton';
import {
  useDismissNotification,
  useInbox,
  useMarkAllRead,
  useMarkRead,
} from '../hooks/useNotifications';

// SCR-F8-01: notification inbox - paginated list with per-row read/dismiss
// and a "Mark all read" header action. Every row action is session-scoped
// server-side (AC-14 IDOR mitigation).

const INBOX_PAGE_SIZE = 20;

export function NotificationInboxPage() {
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, error, refetch, isRefetching } = useInbox(page);
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();
  const dismiss = useDismissNotification();

  const [markAllStatus, setMarkAllStatus] = useState<ButtonStatus>('idle');

  // Row actions are background work with no form of their own: a failure is a toast with Retry.
  const handleMarkRead = (notificationId: number) => {
    markRead.mutate(notificationId, {
      onError: () =>
        toast.error(
          'Could not mark this notification as read. The server did not confirm the change.',
          {
            action: { label: 'Retry', onClick: () => handleMarkRead(notificationId) },
          },
        ),
    });
  };

  const handleMarkAllRead = () => {
    setMarkAllStatus('loading');
    markAllRead.mutate(undefined, {
      onError: () => {
        setMarkAllStatus('error');
        toast.error(
          'Could not mark all notifications as read. Nothing changed, so you can try again.',
          {
            action: { label: 'Retry', onClick: handleMarkAllRead },
          },
        );
      },
      onSuccess: () => setMarkAllStatus('success'),
    });
  };

  const handleDismiss = (notificationId: number) => {
    dismiss.mutate(notificationId, {
      onError: () =>
        toast.error('Could not dismiss this notification. It is still in your inbox.', {
          action: { label: 'Retry', onClick: () => handleDismiss(notificationId) },
        }),
    });
  };

  if (isLoading && !data) return <NotificationInboxSkeleton />;

  return (
    <div className="notifications-page space-y-6">
      <NotionTitle
        icon="bell"
        title="Notifications"
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={handleMarkAllRead}
            status={markAllStatus}
            statusLabels={{ loading: 'Marking…', success: 'All read', error: "Couldn't mark" }}
            onStatusSettled={() => setMarkAllStatus('idle')}
            disabled={isLoading || ((data?.unreadCount ?? 0) === 0 && markAllStatus === 'idle')}
          >
            Mark all read
          </Button>
        }
      />

      {isError ? (
        <ErrorState
          title="Could not load notifications"
          message={error?.message ?? 'Please try again later.'}
          onRetry={() => void refetch()}
          retrying={isRefetching}
        />
      ) : data && data.data.length > 0 ? (
        <>
          <ul className="notifications-page__list enter-stagger">
            {data.data.map((notification) => (
              <li key={notification.notificationId}>
                <NotificationItem
                  notification={notification}
                  onRead={handleMarkRead}
                  onDismiss={handleDismiss}
                />
              </li>
            ))}
          </ul>
          <Pagination
            page={page}
            pageSize={INBOX_PAGE_SIZE}
            total={data.total}
            totalPages={Math.max(1, Math.ceil(data.total / INBOX_PAGE_SIZE))}
            onPageChange={setPage}
          />
        </>
      ) : (
        <EmptyState title="You're all caught up." icon="bell" />
      )}
    </div>
  );
}

export default NotificationInboxPage;
