import '../styles/operations.css';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Checkbox,
  EmptyState,
  ErrorState,
  NotionTitle,
  Pagination,
  Select,
  toast,
} from '@/shared/components';
import { useAuthStore } from '@/features/auth';
import { EventsSkeleton } from './EventsSkeleton';
import { EventCard } from '../components/EventCard';
import { useCancelRegistration, useEvents, useRegisterEvent } from '../hooks/useOperations';
import type { EventType } from '../types';

// SCR-F8-04: public events page - filter bar (type + upcoming toggle) over a
// responsive card grid. Registration requires a session.

const PAGE_SIZE = 12;

const TYPE_OPTIONS: Array<{ value: EventType | 'all'; label: string }> = [
  { value: 'all', label: 'All types' },
  { value: 'webinar', label: 'Webinar' },
  { value: 'workshop', label: 'Workshop' },
  { value: 'competition', label: 'Competition' },
  { value: 'conference', label: 'Conference' },
  { value: 'meetup', label: 'Meetup' },
];

function reasonOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message.replace(/\.$/, '') : '';
}

export function EventsPage() {
  const user = useAuthStore((state) => state.user);
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState<EventType | 'all'>('all');
  // `/events/:eventId` (notification links) opens the list with that event highlighted; past
  // events are included so a link to one never lands on an empty filter.
  const { eventId: linkedParam } = useParams();
  const linkedEventId = linkedParam ? Number(linkedParam) : null;
  const [upcomingOnly, setUpcomingOnly] = useState(linkedEventId === null);
  const [rowError, setRowError] = useState<{ eventId: number; message: string } | null>(null);
  const { data, isLoading, isError, refetch, isRefetching, isPlaceholderData } = useEvents(
    page,
    upcomingOnly,
  );
  const register = useRegisterEvent(page, upcomingOnly);
  const cancel = useCancelRegistration(page, upcomingOnly);

  const pendingEventId = register.isPending
    ? register.variables
    : cancel.isPending
      ? cancel.variables
      : undefined;

  const pendingAction = register.isPending ? 'register' : cancel.isPending ? 'cancel' : null;

  const handleRegister = (eventId: number) => {
    setRowError(null);
    register.mutate(eventId, {
      onSuccess: (result) => {
        toast.success(
          result.status === 'waitlisted'
            ? 'The event is full. You are on the waitlist.'
            : 'You are registered for the event.',
          { action: { label: 'Undo', onClick: () => handleCancel(eventId) } },
        );
      },
      onError: (error) =>
        setRowError({
          eventId,
          message: `Registration failed${reasonOf(error) ? `: ${reasonOf(error)}` : ''}. Try again, or check that the event is still open.`,
        }),
    });
  };

  const handleCancel = (eventId: number) => {
    setRowError(null);
    cancel.mutate(eventId, {
      onSuccess: () =>
        toast.success('Registration cancelled.', {
          action: { label: 'Undo', onClick: () => handleRegister(eventId) },
        }),
      onError: (error) =>
        setRowError({
          eventId,
          message: `Cancellation failed${reasonOf(error) ? `: ${reasonOf(error)}` : ''}. Try again, or keep your registration.`,
        }),
    });
  };

  const filtered = data?.data.filter(
    (event) => eventType === 'all' || event.eventType === eventType,
  );

  useEffect(() => {
    if (linkedEventId === null || !filtered?.length) return;
    document.getElementById(`event-${linkedEventId}`)?.scrollIntoView({ block: 'center' });
  }, [linkedEventId, filtered]);

  if (isLoading) return <EventsSkeleton />;

  return (
    <div className="events-page">
      <NotionTitle icon="calendar" title="Events" />

      <div className="events-page__filters">
        <Select
          label="Type"
          inline
          value={eventType}
          options={TYPE_OPTIONS}
          onChange={(event) => {
            setEventType(event.target.value as EventType | 'all');
            setPage(1);
          }}
        />
        <Checkbox
          label="Upcoming only"
          checked={upcomingOnly}
          onChange={(event) => {
            setUpcomingOnly(event.target.checked);
            setPage(1);
          }}
        />
      </div>

      {isError ? (
        <ErrorState
          title="Could not load events"
          message="The event list did not load. Try again."
          onRetry={() => void refetch()}
          retrying={isRefetching}
        />
      ) : filtered && filtered.length > 0 ? (
        <div
          className={
            isPlaceholderData
              ? 'events-page__content events-page__content--pending'
              : 'events-page__content'
          }
          aria-busy={isPlaceholderData}
        >
          <div className="events-page__grid enter-stagger">
            {filtered.map((event) => (
              <div
                key={event.eventId}
                id={`event-${event.eventId}`}
                className={event.eventId === linkedEventId ? 'events-page__linked' : undefined}
              >
                <EventCard
                  event={event}
                  onRegister={handleRegister}
                  onCancel={handleCancel}
                  isPending={pendingEventId === event.eventId}
                  pendingAction={pendingEventId === event.eventId ? pendingAction : null}
                  isSignedIn={Boolean(user)}
                  error={rowError?.eventId === event.eventId ? rowError.message : null}
                />
              </div>
            ))}
          </div>
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data?.total ?? 0}
            totalPages={Math.max(1, Math.ceil((data?.total ?? 0) / PAGE_SIZE))}
            onPageChange={setPage}
          />
        </div>
      ) : (
        <EmptyState title="No upcoming events." icon="calendar" />
      )}
    </div>
  );
}

export default EventsPage;
