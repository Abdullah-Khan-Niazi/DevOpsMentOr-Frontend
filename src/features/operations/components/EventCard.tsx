import '../styles/operations.css';
import { Button, Card, Clamp, Icon, InlineAlert, type IconName } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import type { EventDto } from '../types';
import { formatDateTime, safeHttpUrl } from '@/shared/utils';

// SCR-F8-04: event listing card - event type, local-time date, capacity bar
// and Register/Waitlisted/Registered button states. The register action is
// authenticated; anonymous visitors see a sign-in button instead.

interface EventCardProps {
  event: EventDto;
  onRegister: (eventId: number) => void;
  onCancel: (eventId: number) => void;
  /** True only while this event's own register or cancel request is in flight. */
  isPending: boolean;
  /** Which request is in flight: the row is already updated optimistically, so the loader label follows it. */
  pendingAction?: 'register' | 'cancel' | null;
  isSignedIn: boolean;
  /** Precise reason the last register or cancel for this event failed. */
  error?: string | null;
}

const TYPE_LABEL: Record<EventDto['eventType'], string> = {
  webinar: 'Webinar',
  workshop: 'Workshop',
  competition: 'Competition',
  conference: 'Conference',
  meetup: 'Meetup',
};

const TYPE_ICON: Record<EventDto['eventType'], IconName> = {
  webinar: 'video',
  workshop: 'lesson',
  competition: 'trophy',
  conference: 'megaphone',
  meetup: 'group-add',
};

function formatStart(startTime: string, timezone: string | null): string {
  const date = new Date(startTime);
  return `${formatDateTime(date)}${timezone ? ` ${timezone}` : ''}`;
}

/** Deadline check lives in a module-level helper so render stays pure. */
function isDeadlinePassed(deadline: string | null): boolean {
  return deadline !== null && new Date(deadline).getTime() < Date.now();
}

export function EventCard({
  event,
  onRegister,
  onCancel,
  isPending,
  pendingAction = null,
  isSignedIn,
  error,
}: EventCardProps) {
  const isWaitlisted = event.registrationStatus === 'waitlisted';
  const isRegistered = event.registrationStatus === 'registered';
  const deadlinePassed = isDeadlinePassed(event.registrationDeadline);
  // The public event row carries only `isFull`, not the attendee count, so the
  // capacity bar can only show full or open. It never shows a made-up partial fill.
  const hasCapacityLimit = event.maxAttendees > 0;
  const bannerUrl = safeHttpUrl(event.bannerUrl);

  return (
    <Card className="event-card">
      {bannerUrl ? (
        <img
          src={bannerUrl}
          alt=""
          width={280}
          height={140}
          className="event-card__banner"
          loading="lazy"
          decoding="async"
        />
      ) : null}
      <div className="event-card__body">
        <div className="event-card__head">
          <span className="event-card__type">
            <Icon name={TYPE_ICON[event.eventType]} size={16} />
            {TYPE_LABEL[event.eventType]}
          </span>
          <span
            className={
              event.isFree
                ? 'event-card__price event-card__price--free tnum'
                : 'event-card__price tnum'
            }
          >
            {event.isFree ? 'Free' : `$${event.price}`}
          </span>
        </div>
        <h3 className="event-card__title ugc">{event.title}</h3>
        {event.description ? (
          <Clamp lines={3} className="event-card__description ugc">
            {event.description}
          </Clamp>
        ) : null}
        <p className="event-card__meta tnum">
          <span>{formatStart(event.startTime, event.timezone)}</span>
          {event.location ? (
            <span className="event-card__location ugc">
              <Icon name="pin" size={14} />
              {event.location}
            </span>
          ) : null}
        </p>
        {hasCapacityLimit ? (
          <div className="event-card__capacity">
            <div className="event-card__capacity-track">
              <div
                className="event-card__capacity-fill"
                data-full={event.isFull}
                style={{ width: event.isFull ? '100%' : '0%' }}
              />
            </div>
            <span className="event-card__capacity-label">
              {event.isFull ? 'Full' : 'Spots available'}
            </span>
          </div>
        ) : (
          <span className="event-card__capacity-label">No seat limit</span>
        )}
        <div className="event-card__actions">
          {!isSignedIn ? (
            <Button
              size="sm"
              href={`${ROUTES.LOGIN}?redirect=${encodeURIComponent(ROUTES.EVENTS)}`}
            >
              Sign in to register
            </Button>
          ) : isRegistered ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onCancel(event.eventId)}
              status={isPending ? 'loading' : 'idle'}
              statusLabels={{
                loading: pendingAction === 'register' ? 'Registering…' : 'Cancelling…',
              }}
              iconName={isWaitlisted ? undefined : 'check-circle'}
            >
              {isWaitlisted ? 'Waitlisted, cancel' : 'Registered, cancel'}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => onRegister(event.eventId)}
              disabled={event.isFull || deadlinePassed}
              status={isPending ? 'loading' : 'idle'}
              statusLabels={{
                loading: pendingAction === 'cancel' ? 'Cancelling…' : 'Registering…',
              }}
            >
              {event.isFull
                ? 'Full'
                : deadlinePassed
                  ? 'Registration closed'
                  : isWaitlisted
                    ? 'Join waitlist'
                    : 'Register'}
            </Button>
          )}
        </div>
        {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
      </div>
    </Card>
  );
}

export default EventCard;
