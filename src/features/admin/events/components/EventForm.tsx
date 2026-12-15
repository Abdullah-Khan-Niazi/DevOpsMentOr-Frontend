import { useState } from 'react';
import { Checkbox, InlineAlert, Input, Select, Textarea } from '@/shared/components';
import type { AdminEventDto, CreateEventPayload, EventType } from '../types';

export const EVENT_TYPES: EventType[] = [
  'webinar',
  'workshop',
  'competition',
  'conference',
  'meetup',
];

export const EVENT_TYPE_LABEL: Record<EventType, string> = {
  webinar: 'Webinar',
  workshop: 'Workshop',
  competition: 'Competition',
  conference: 'Conference',
  meetup: 'Meetup',
};

const TYPE_OPTIONS = EVENT_TYPES.map((type) => ({ value: type, label: EVENT_TYPE_LABEL[type] }));

export interface EventDraft {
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

export const EMPTY_EVENT_DRAFT: EventDraft = {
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

/** ISO → `datetime-local` value in the browser's zone. */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

export function draftFromEvent(event: AdminEventDto): EventDraft {
  return {
    title: event.title,
    description: event.description ?? '',
    location: event.location ?? '',
    eventType: event.eventType,
    startTime: toLocalInput(event.startTime),
    endTime: toLocalInput(event.endTime),
    timezone: event.timezone ?? '',
    maxAttendees: String(event.maxAttendees),
    isFree: event.isFree,
    price: event.price,
    registrationDeadline: toLocalInput(event.registrationDeadline),
  };
}

export type EventDraftErrors = Partial<Record<'title' | 'startTime' | 'endTime', string>>;

export function validateEventDraft(draft: EventDraft): EventDraftErrors {
  const errors: EventDraftErrors = {};
  const titleLength = draft.title.trim().length;
  if (titleLength < 3) {
    const missing = 3 - titleLength;
    errors.title = `Title needs ${missing} more ${missing === 1 ? 'character' : 'characters'} (3 minimum)`;
  }
  if (!draft.startTime) errors.startTime = 'Enter a start time';
  if (draft.endTime && draft.startTime && new Date(draft.endTime) <= new Date(draft.startTime)) {
    errors.endTime = 'End time must be after the start time';
  }
  return errors;
}

/** Draft → API payload. Empty optional fields are sent as `null` so an edit can clear them. */
export function payloadFromDraft(draft: EventDraft): CreateEventPayload {
  return {
    title: draft.title.trim(),
    description: draft.description.trim() || null,
    location: draft.location.trim() || null,
    eventType: draft.eventType,
    startTime: new Date(draft.startTime).toISOString(),
    endTime: draft.endTime ? new Date(draft.endTime).toISOString() : null,
    timezone: draft.timezone.trim() || null,
    maxAttendees: Number(draft.maxAttendees) || 0,
    isFree: draft.isFree,
    price: draft.isFree ? 0 : Number(draft.price) || 0,
    registrationDeadline: draft.registrationDeadline
      ? new Date(draft.registrationDeadline).toISOString()
      : null,
  };
}

export interface EventFormProps {
  draft: EventDraft;
  onChange: (next: EventDraft) => void;
  errors: EventDraftErrors;
  onClearError: (field: keyof EventDraftErrors) => void;
  submitError: string | null;
  disabled?: boolean;
}

/** Event fields for the create and edit drawers. */
export function EventForm({
  draft,
  onChange,
  errors,
  onClearError,
  submitError,
  disabled = false,
}: EventFormProps) {
  const [timezoneHint] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const set = <K extends keyof EventDraft>(key: K, value: EventDraft[K]) =>
    onChange({ ...draft, [key]: value });

  return (
    <fieldset className="grid gap-4" disabled={disabled}>
      <Input
        label="Title"
        value={draft.title}
        error={errors.title}
        maxLength={160}
        onChange={(event) => {
          set('title', event.target.value);
          onClearError('title');
        }}
      />
      <Textarea
        label="Description"
        rows={4}
        value={draft.description}
        onChange={(event) => set('description', event.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Type"
          options={TYPE_OPTIONS}
          value={draft.eventType}
          onChange={(event) => set('eventType', event.target.value as EventType)}
        />
        <Input
          label="Location"
          placeholder="Online, or a venue"
          value={draft.location}
          onChange={(event) => set('location', event.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Start time"
          type="datetime-local"
          value={draft.startTime}
          error={errors.startTime}
          onChange={(event) => {
            set('startTime', event.target.value);
            onClearError('startTime');
          }}
        />
        <Input
          label="End time"
          type="datetime-local"
          value={draft.endTime}
          error={errors.endTime}
          onChange={(event) => {
            set('endTime', event.target.value);
            onClearError('endTime');
          }}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Timezone"
          placeholder={timezoneHint}
          hint="Shown to attendees. Times above use your browser's zone."
          value={draft.timezone}
          onChange={(event) => set('timezone', event.target.value)}
        />
        <Input
          label="Registration deadline"
          type="datetime-local"
          value={draft.registrationDeadline}
          onChange={(event) => set('registrationDeadline', event.target.value)}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Max attendees"
          type="number"
          min={0}
          hint="0 means no limit."
          value={draft.maxAttendees}
          onChange={(event) => set('maxAttendees', event.target.value)}
        />
        {!draft.isFree ? (
          <Input
            label="Price (USD)"
            type="number"
            min={0}
            step="0.01"
            value={draft.price}
            onChange={(event) => set('price', event.target.value)}
          />
        ) : null}
      </div>
      <Checkbox
        label="Free event"
        checked={draft.isFree}
        onChange={(event) => set('isFree', event.target.checked)}
      />
      {submitError ? <InlineAlert tone="error">{submitError}</InlineAlert> : null}
    </fieldset>
  );
}
