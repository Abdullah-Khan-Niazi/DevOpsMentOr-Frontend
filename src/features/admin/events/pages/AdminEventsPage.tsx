import '../styles/events-admin.css';
import { useState } from 'react';
import {
  Button,
  type ButtonStatus,
  Card,
  Checkbox,
  EmptyState,
  ErrorState,
  Input,
  InlineAlert,
  PageHeader,
  Select,
  Textarea,
} from '@/shared/components';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminEventsSkeleton } from './AdminEventsSkeleton';
import { useAdminEventAttendees, useAdminEvents } from '../hooks/useAdminEvents';
import type { EventType } from '../types';

// SCR-F8-10: admin events - create form plus attendee roster lookup.
// Backend F8 exposes OPS-24..26 only (create/update/attendees); there is
// intentionally no admin list endpoint in the F8 contract, so the page is
// form-first and attendees are looked up by event id.

const EVENT_TYPES: EventType[] = ['webinar', 'workshop', 'competition', 'conference', 'meetup'];

const TYPE_LABEL: Record<EventType, string> = {
  webinar: 'Webinar',
  workshop: 'Workshop',
  competition: 'Competition',
  conference: 'Conference',
  meetup: 'Meetup',
};

const TYPE_OPTIONS = EVENT_TYPES.map((type) => ({ value: type, label: TYPE_LABEL[type] }));

const STATUS_LABEL: Record<string, string> = {
  registered: 'Registered',
  attended: 'Attended',
  cancelled: 'Cancelled',
  waitlisted: 'Waitlisted',
};

interface EventDraft {
  title: string;
  description: string;
  location: string;
  eventType: EventType;
  startTime: string;
  endTime: string;
  timezone: string;
  maxAttendees: string;
  isFree: boolean;
  price: string;
  registrationDeadline: string;
}

const EMPTY_DRAFT: EventDraft = {
  title: '',
  description: '',
  location: '',
  eventType: 'webinar',
  startTime: '',
  endTime: '',
  timezone: '',
  maxAttendees: '100',
  isFree: true,
  price: '0',
  registrationDeadline: '',
};

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString();
}

export function AdminEventsPage() {
  const { create } = useAdminEvents();
  const [draft, setDraft] = useState<EventDraft>(EMPTY_DRAFT);
  const [attendeeLookup, setAttendeeLookup] = useState('');
  const [attendeeId, setAttendeeId] = useState<number | null>(null);
  const attendees = useAdminEventAttendees(attendeeId ?? 0, 1);
  const [errors, setErrors] = useState<Partial<Record<'title' | 'startTime' | 'endTime', string>>>(
    {},
  );
  const [lookupError, setLookupError] = useState<string | undefined>(undefined);
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const setField = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const handleLookup = () => {
    const eventId = Number(attendeeLookup);
    if (!Number.isInteger(eventId) || eventId <= 0) {
      setLookupError('Enter an event ID as a whole number, like 7');
      return;
    }
    setLookupError(undefined);
    setAttendeeId(eventId);
  };

  const handleSubmit = () => {
    const titleLength = draft.title.trim().length;
    const nextErrors: typeof errors = {};
    if (titleLength < 3) {
      nextErrors.title = `Title needs ${3 - titleLength} more ${3 - titleLength === 1 ? 'character' : 'characters'} (3 minimum)`;
    }
    if (!draft.startTime) {
      nextErrors.startTime = 'Enter a start time';
    }
    if (draft.endTime && draft.startTime && new Date(draft.endTime) <= new Date(draft.startTime)) {
      nextErrors.endTime = 'End time must be after the start time';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSaveError(null);
    create.mutate(
      {
        title: draft.title.trim(),
        description: draft.description.trim() || null,
        location: draft.location.trim() || null,
        eventType: draft.eventType,
        startTime: new Date(draft.startTime).toISOString(),
        endTime: draft.endTime ? new Date(draft.endTime).toISOString() : null,
        timezone: draft.timezone.trim() || null,
        maxAttendees: Number(draft.maxAttendees) || 0,
        isFree: draft.isFree,
        price: Number(draft.price) || 0,
        registrationDeadline: draft.registrationDeadline
          ? new Date(draft.registrationDeadline).toISOString()
          : null,
      },
      {
        onSuccess: () => setSaveStatus('success'),
        onError: (error) => {
          setSaveStatus('error');
          setSaveError(getErrorMessage(error, 'The event was not created. Try again.'));
        },
      },
    );
  };

  return (
    <div className="events-admin-page">
      <PageHeader title="Events" />

      <Card className="events-admin-page__form">
        <h2 className="events-admin-page__form-title">New event</h2>
        <Input
          label="Title"
          value={draft.title}
          error={errors.title}
          onChange={(event) => {
            setField('title', event.target.value);
            setErrors((prev) => ({ ...prev, title: undefined }));
          }}
          maxLength={160}
        />
        <Textarea
          label="Description"
          rows={3}
          value={draft.description}
          onChange={(event) => setField('description', event.target.value)}
        />
        <div className="events-admin-page__grid">
          <Input
            label="Location"
            value={draft.location}
            onChange={(event) => setField('location', event.target.value)}
          />
          <Select
            label="Type"
            options={TYPE_OPTIONS}
            value={draft.eventType}
            onChange={(event) => setField('eventType', event.target.value as EventType)}
          />
        </div>
        <div className="events-admin-page__grid">
          <Input
            label="Start time"
            type="datetime-local"
            value={draft.startTime}
            error={errors.startTime}
            onChange={(event) => {
              setField('startTime', event.target.value);
              setErrors((prev) => ({ ...prev, startTime: undefined }));
            }}
          />
          <Input
            label="End time"
            type="datetime-local"
            value={draft.endTime}
            error={errors.endTime}
            onChange={(event) => {
              setField('endTime', event.target.value);
              setErrors((prev) => ({ ...prev, endTime: undefined }));
            }}
          />
          <Input
            label="Timezone"
            placeholder="UTC"
            value={draft.timezone}
            onChange={(event) => setField('timezone', event.target.value)}
          />
        </div>
        <div className="events-admin-page__grid">
          <Input
            label="Max attendees"
            type="number"
            min={0}
            value={draft.maxAttendees}
            onChange={(event) => setField('maxAttendees', event.target.value)}
          />
          <Input
            label="Registration deadline"
            type="datetime-local"
            value={draft.registrationDeadline}
            onChange={(event) => setField('registrationDeadline', event.target.value)}
          />
        </div>
        <div className="events-admin-page__grid">
          <Checkbox
            label="Free event"
            checked={draft.isFree}
            onChange={(event) => setField('isFree', event.target.checked)}
          />
          {!draft.isFree ? (
            <Input
              label="Price (USD)"
              type="number"
              min={0}
              step="0.01"
              value={draft.price}
              onChange={(event) => setField('price', event.target.value)}
            />
          ) : null}
        </div>
        {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}
        <div className="events-admin-page__form-actions">
          <Button
            onClick={handleSubmit}
            status={create.isPending ? 'loading' : saveStatus}
            statusLabels={{ loading: 'Creating…', success: 'Created', error: "Couldn't create" }}
            onStatusSettled={(settled) => {
              setSaveStatus('idle');
              if (settled === 'success') setDraft(EMPTY_DRAFT);
            }}
          >
            Create event
          </Button>
        </div>
      </Card>

      <Card className="events-admin-page__attendees">
        <h2 className="events-admin-page__form-title">Attendees</h2>
        <div className="events-admin-page__attendees-lookup">
          <Input
            label="Event ID"
            type="number"
            min={1}
            value={attendeeLookup}
            error={lookupError}
            onChange={(event) => {
              setAttendeeLookup(event.target.value);
              setLookupError(undefined);
            }}
          />
          <Button
            variant="secondary"
            onClick={handleLookup}
            isLoading={attendees.isFetching && attendeeId !== null}
          >
            Load roster
          </Button>
        </div>
        {attendeeId !== null ? (
          attendees.isError ? (
            <ErrorState
              title="Could not load attendees"
              error={attendees.error}
              onRetry={() => void attendees.refetch()}
              retrying={attendees.isRefetching}
            />
          ) : attendees.isLoading ? (
            <AdminEventsSkeleton />
          ) : attendees.data && attendees.data.data.length > 0 ? (
            <div className="events-admin-page__table-wrap">
              <table className="events-admin-page__table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Status</th>
                    <th>Registered at</th>
                  </tr>
                </thead>
                <tbody>
                  {attendees.data.data.map((attendee) => (
                    <tr key={attendee.registrationId}>
                      <td>
                        {attendee.fullName ?? attendee.attendeeName ?? `User ${attendee.userId}`}
                      </td>
                      <td>{attendee.attendeeEmail ?? attendee.email}</td>
                      <td>{STATUS_LABEL[attendee.status]}</td>
                      <td>{formatDate(attendee.registeredAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon="group-add" title="No attendees for this event yet" />
          )
        ) : null}
      </Card>
    </div>
  );
}

export default AdminEventsPage;
