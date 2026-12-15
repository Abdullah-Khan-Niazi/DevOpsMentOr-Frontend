import '../styles/notificationBell.css';
import { Link } from 'react-router-dom';
import { Icon } from '@/shared/components/Icon';
import { useAttentionPulse } from '@/shared/hooks';
import { ROUTES } from '@/shared/constants';
import { useUnreadCount } from '../hooks/useNotifications';

// SCR-F8-01: sidebar bell with the unread count as plain text beside the icon. The bell wiggles
// when a new notification arrives. Polls the inbox (unreadOnly, limit 1) every 60s while the tab
// is visible, then navigates to the full inbox on click.

export function NotificationBell() {
  const { data: unreadCount, isLoading } = useUnreadCount();
  const count = unreadCount ?? 0;
  const wiggle = useAttentionPulse(count);
  const label = count > 99 ? '99+' : String(count);

  return (
    <Link
      to={ROUTES.NOTIFICATIONS}
      className="notification-bell"
      aria-label={`Notifications${count ? ` (${count} unread)` : ''}`}
    >
      <Icon
        name="bell"
        className={wiggle ? 'notification-bell__icon icon-wiggle' : 'notification-bell__icon'}
      />
      {!isLoading && count > 0 ? (
        <span className="notification-bell__count" aria-hidden="true">
          {label}
        </span>
      ) : null}
    </Link>
  );
}

export default NotificationBell;
