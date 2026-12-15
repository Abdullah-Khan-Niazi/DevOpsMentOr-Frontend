import { formatDateTime } from '@/shared/utils';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  ConfirmDialog,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  NotionPage,
  NotionTitle,
  Pagination,
  PropertyList,
  SearchInput,
  Select,
  StatBlocks,
  ToggleBlock,
  toast,
  type DataTableColumn,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { mutationStatus, useDebounce } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import {
  EMPTY_EVENT_DRAFT,
  EVENT_TYPE_LABEL,
  EVENT_TYPES,
  EventForm,
  draftFromEvent,
  payloadFromDraft,
  validateEventDraft,
  type EventDraft,
  type EventDraftErrors,
} from '../components/EventForm';
import {
  ATTENDEES_PAGE_SIZE,
  useAdminEventAttendees,
  useAdminEventList,
  useAdminEvents,
} from '../hooks/useAdminEvents';
import type {
  AdminEventDto,
  AttendeeStatus,
  EventAttendeeDto,
  EventStatusFilter,
  EventType,
  EventWhen,
} from '../types';
import { AdminEventsSkeleton } from './AdminEventsSkeleton';

const PAGE_SIZE = 20;

const STATUS_LABEL: Record<AttendeeStatus, string> = {
  registered: 'Registered',
  attended: 'Attended',
  cancelled: 'Cancelled',
  waitlisted: 'Waitlisted',
};

type EventState = 'upcoming' | 'live' | 'past' | 'cancelled';

function eventState(event: AdminEventDto, now = Date.now()): EventState {
  if (!event.isActive) return 'cancelled';
  const start = new Date(event.startTime).getTime();
  const end = event.endTime ? new Date(event.endTime).getTime() : start;
  if (now < start) return 'upcoming';
  if (now <= end) return 'live';
  return 'past';
}

function EventStateText({ event }: { event: AdminEventDto }) {
  const state = eventState(event);
  if (state === 'cancelled') return <span className="text-error">Cancelled</span>;
  if (state === 'live') return <span className="text-success">Happening now</span>;
  if (state === 'upcoming') return <span>Upcoming</span>;
  return <span className="text-muted">Ended</span>;
}

function capacityText(event: AdminEventDto): string {
  return event.maxAttendees > 0
    ? `${event.registeredCount} / ${event.maxAttendees}`
    : `${event.registeredCount}`;
}

const EVENT_COLUMNS: DataTableColumn<AdminEventDto>[] = [
  {
    id: 'title',
    header: 'Event',
    render: (event) => (
      <>
        <div className="font-medium text-card-foreground">{event.title}</div>
        <div className="text-xs text-muted">
          {EVENT_TYPE_LABEL[event.eventType]}
          {event.location ? ` · ${event.location}` : ''}
        </div>
      </>
    ),
  },
  {
    id: 'start',
    header: 'Starts',
    nowrap: true,
    hideBelow: 'sm',
    render: (event) => formatDateTime(event.startTime),
  },
  {
    id: 'registrations',
    header: 'Registered',
    align: 'end',
    nowrap: true,
    render: (event) => (
      <>
        <div className="tabular-nums">{capacityText(event)}</div>
        {event.waitlistedCount > 0 ? (
          <div className="text-xs text-muted">{event.waitlistedCount} waitlisted</div>
        ) : null}
      </>
    ),
  },
  {
    id: 'price',
    header: 'Price',
    hideBelow: 'md',
    align: 'end',
    muted: true,
    render: (event) => (event.isFree ? 'Free' : `$${event.price}`),
  },
  {
    id: 'status',
    header: 'Status',
    nowrap: true,
    hideBelow: 'sm',
    render: (event) => <EventStateText event={event} />,
  },
];

const ATTENDEE_COLUMNS: DataTableColumn<EventAttendeeDto>[] = [
  {
    id: 'name',
    header: 'Attendee',
    sortValue: (a) => (a.fullName ?? a.attendeeName ?? '').toLowerCase(),
    render: (a) => (
      <>
        <Link
          to={ROUTES.ADMIN_USER_DETAIL.replace(':userId', String(a.userId))}
          className="font-medium text-card-foreground hover:underline"
        >
          {a.fullName ?? a.attendeeName ?? `User ${a.userId}`}
        </Link>
        <div className="font-mono text-xs text-muted [overflow-wrap:anywhere]">
          {a.attendeeEmail ?? a.email}
        </div>
      </>
    ),
  },
  {
    id: 'status',
    header: 'Status',
    nowrap: true,
    sortValue: (a) => a.status,
    render: (a) => STATUS_LABEL[a.status],
  },
  {
    id: 'registeredAt',
    header: 'Registered at',
    hideBelow: 'sm',
    align: 'end',
    nowrap: true,
    muted: true,
    sortValue: (a) => new Date(a.registeredAt).getTime(),
    render: (a) => formatDateTime(a.registeredAt),
  },
];

/* ─── Attendees of one event ───────────────────────────────────────────── */

function EventAttendees({ eventId }: { eventId: number }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<AttendeeStatus | ''>('');
  const attendees = useAdminEventAttendees(eventId, page, status || undefined);

  return (
    <div className="grid gap-3">
      <DataToolbar>
        <Select
          aria-label="Attendee status"
          size="sm"
          inline
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as AttendeeStatus | '');
            setPage(1);
          }}
          options={[
            { value: '', label: 'All statuses' },
            ...(Object.keys(STATUS_LABEL) as AttendeeStatus[]).map((value) => ({
              value,
              label: STATUS_LABEL[value],
            })),
          ]}
        />
      </DataToolbar>
      {attendees.isError ? (
        <ErrorState
          compact
          title="Could not load attendees"
          error={attendees.error}
          onRetry={() => void attendees.refetch()}
          retrying={attendees.isRefetching}
        />
      ) : attendees.isLoading ? (
        <AdminEventsSkeleton />
      ) : attendees.data && attendees.data.data.length > 0 ? (
        <>
          <DataTable
            label="Attendees"
            rows={attendees.data.data}
            rowKey={(a) => a.registrationId}
            columns={ATTENDEE_COLUMNS}
            busy={attendees.isPlaceholderData}
          />
          <Pagination
            page={attendees.data.page}
            pageSize={ATTENDEES_PAGE_SIZE}
            total={attendees.data.total}
            totalPages={Math.max(1, Math.ceil(attendees.data.total / ATTENDEES_PAGE_SIZE))}
            onPageChange={setPage}
            isLoading={attendees.isPlaceholderData}
          />
        </>
      ) : (
        <EmptyState
          icon="group-add"
          title={
            status ? `No ${STATUS_LABEL[status].toLowerCase()} attendees` : 'No registrations yet'
          }
        />
      )}
    </div>
  );
}

/* ─── Page ─────────────────────────────────────────────────────────────── */

type FormMode = { kind: 'create' } | { kind: 'edit'; event: AdminEventDto };

export function AdminEventsPage() {
  const { create, update, remove } = useAdminEvents();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search.trim(), 300);
  const [when, setWhen] = useState<EventWhen>('upcoming');
  const [eventType, setEventType] = useState<EventType | ''>('');
  const [status, setStatus] = useState<EventStatusFilter | ''>('');

  const list = useAdminEventList({
    page,
    pageSize: PAGE_SIZE,
    when,
    eventType: eventType || undefined,
    status: status || undefined,
    search: debouncedSearch || undefined,
  });
  const upcoming = useAdminEventList({ page: 1, pageSize: 1, when: 'upcoming', status: 'active' });
  const past = useAdminEventList({ page: 1, pageSize: 1, when: 'past', status: 'active' });
  const cancelled = useAdminEventList({ page: 1, pageSize: 1, when: 'all', status: 'cancelled' });

  const [selected, setSelected] = useState<AdminEventDto | null>(null);
  const [form, setForm] = useState<FormMode | null>(null);
  const [draft, setDraft] = useState<EventDraft>(EMPTY_EVENT_DRAFT);
  const [errors, setErrors] = useState<EventDraftErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'cancel' | 'delete' | null>(null);

  const applyFilter = (next: { when?: EventWhen; status?: EventStatusFilter | '' }) => {
    if (next.when !== undefined) setWhen(next.when);
    if (next.status !== undefined) setStatus(next.status);
    setPage(1);
  };

  const openForm = (mode: FormMode) => {
    setForm(mode);
    setDraft(mode.kind === 'edit' ? draftFromEvent(mode.event) : EMPTY_EVENT_DRAFT);
    setErrors({});
    setSubmitError(null);
  };

  const formDirty =
    form !== null &&
    JSON.stringify(draft) !==
      JSON.stringify(form.kind === 'edit' ? draftFromEvent(form.event) : EMPTY_EVENT_DRAFT);
  const saving = create.isPending || update.isPending;

  const handleSubmit = () => {
    if (!form) return;
    const nextErrors = validateEventDraft(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setSubmitError(null);
    const payload = payloadFromDraft(draft);
    if (form.kind === 'create') {
      create.mutate(payload, {
        onSuccess: (event) => {
          toast.success(`${event.title} created`);
          setForm(null);
          setSelected(event);
        },
        onError: (error) =>
          setSubmitError(getErrorMessage(error, 'The event was not created. Try again.')),
      });
    } else {
      update.mutate(
        { eventId: form.event.eventId, payload },
        {
          onSuccess: (event) => {
            toast.success('Event updated');
            setForm(null);
            setSelected(event);
          },
          onError: (error) =>
            setSubmitError(getErrorMessage(error, 'The changes were not saved. Try again.')),
        },
      );
    }
  };

  const setActive = (event: AdminEventDto, isActive: boolean) =>
    update.mutateAsync(
      { eventId: event.eventId, payload: { isActive } },
      {
        onSuccess: (next) => {
          toast.success(isActive ? 'Event reopened' : 'Event cancelled');
          setSelected(next);
          setConfirm(null);
        },
        onError: (error) => toast.error(getErrorMessage(error, 'The event was not changed.')),
      },
    );

  const handleDelete = (event: AdminEventDto) =>
    remove.mutateAsync(event.eventId, {
      onSuccess: () => {
        toast.success(`${event.title} deleted`);
        setConfirm(null);
        setSelected(null);
      },
      onError: (error) => toast.error(getErrorMessage(error, 'The event was not deleted.')),
    });

  const rows = list.data?.data ?? [];
  const filtered = Boolean(debouncedSearch || eventType || status || when !== 'upcoming');

  return (
    <NotionPage>
      <NotionTitle
        icon="calendar"
        title="Events"
        actions={
          <Button
            variant="primary"
            size="sm"
            iconName="plus"
            onClick={() => openForm({ kind: 'create' })}
          >
            New event
          </Button>
        }
      />

      <StatBlocks
        loading={upcoming.isLoading || past.isLoading || cancelled.isLoading}
        items={[
          {
            label: 'Upcoming',
            value: upcoming.data?.total ?? 0,
            onClick: () => applyFilter({ when: 'upcoming', status: 'active' }),
          },
          {
            label: 'Past',
            value: past.data?.total ?? 0,
            onClick: () => applyFilter({ when: 'past', status: 'active' }),
          },
          {
            label: 'Cancelled',
            value: cancelled.data?.total ?? 0,
            tone: (cancelled.data?.total ?? 0) > 0 ? 'warning' : 'neutral',
            onClick: () => applyFilter({ when: 'all', status: 'cancelled' }),
          },
        ]}
      />

      <section className="grid gap-4" aria-label="All events">
        <DataToolbar>
          <SearchInput
            id="events-search"
            size="sm"
            className="min-w-0 flex-1 basis-56"
            label="Search event titles"
            value={search}
            onValueChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
          />
          <Select
            aria-label="When"
            size="sm"
            inline
            value={when}
            onChange={(event) => applyFilter({ when: event.target.value as EventWhen })}
            options={[
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'past', label: 'Past' },
              { value: 'all', label: 'Any time' },
            ]}
          />
          <Select
            aria-label="Type"
            size="sm"
            inline
            value={eventType}
            onChange={(event) => {
              setEventType(event.target.value as EventType | '');
              setPage(1);
            }}
            options={[
              { value: '', label: 'All types' },
              ...EVENT_TYPES.map((type) => ({ value: type, label: EVENT_TYPE_LABEL[type] })),
            ]}
          />
          <Select
            aria-label="Status"
            size="sm"
            inline
            value={status}
            onChange={(event) =>
              applyFilter({ status: event.target.value as EventStatusFilter | '' })
            }
            options={[
              { value: '', label: 'Active and cancelled' },
              { value: 'active', label: 'Active' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
          />
        </DataToolbar>

        {list.isError ? (
          <ErrorState
            title="Could not load events"
            error={list.error}
            onRetry={() => void list.refetch()}
            retrying={list.isRefetching}
          />
        ) : list.isLoading ? (
          <AdminEventsSkeleton />
        ) : rows.length === 0 ? (
          <EmptyState
            icon="calendar"
            title={filtered ? 'No events match these filters' : 'No upcoming events'}
            message={filtered ? undefined : 'Create an event to open registrations.'}
          />
        ) : (
          <>
            <DataTable
              label="Events"
              rows={rows}
              rowKey={(event) => event.eventId}
              columns={EVENT_COLUMNS}
              onRowClick={setSelected}
              isRowSelected={(event) => event.eventId === selected?.eventId}
              busy={list.isPlaceholderData}
            />
            <Pagination
              page={list.data?.page ?? page}
              pageSize={PAGE_SIZE}
              total={list.data?.total ?? 0}
              totalPages={list.data?.totalPages ?? 1}
              onPageChange={setPage}
              isLoading={list.isPlaceholderData}
            />
          </>
        )}
      </section>

      {/* Event detail: properties, actions and the attendee roster. */}
      <Drawer
        open={selected !== null && form === null}
        onClose={() => setSelected(null)}
        title={selected?.title ?? 'Event'}
        size="lg"
      >
        {selected ? (
          <div className="grid gap-6">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                iconName="edit"
                onClick={() => openForm({ kind: 'edit', event: selected })}
              >
                Edit
              </Button>
              {selected.isActive ? (
                <Button
                  variant="secondary"
                  size="sm"
                  iconName="block"
                  onClick={() => setConfirm('cancel')}
                >
                  Cancel event
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  iconName="restart"
                  status={mutationStatus(update)}
                  statusLabels={{
                    loading: 'Reopening…',
                    success: 'Reopened',
                    error: "Couldn't reopen",
                  }}
                  onClick={() => void setActive(selected, true).catch(() => undefined)}
                >
                  Reopen event
                </Button>
              )}
              <Button
                variant="danger"
                size="sm"
                iconName="delete"
                onClick={() => setConfirm('delete')}
              >
                Delete
              </Button>
            </div>

            <PropertyList
              items={[
                { label: 'Status', icon: 'info', value: <EventStateText event={selected} /> },
                { label: 'Type', icon: 'layers', value: EVENT_TYPE_LABEL[selected.eventType] },
                { label: 'Starts', icon: 'calendar', value: formatDateTime(selected.startTime) },
                { label: 'Ends', icon: 'clock', value: formatDateTime(selected.endTime) },
                ...(selected.timezone
                  ? [{ label: 'Timezone', icon: 'globe' as const, value: selected.timezone }]
                  : []),
                { label: 'Location', icon: 'pin', value: selected.location ?? '-' },
                {
                  label: 'Registered',
                  icon: 'users',
                  value: `${capacityText(selected)}${selected.maxAttendees > 0 ? ' seats taken' : ' (no limit)'}${selected.waitlistedCount > 0 ? `, ${selected.waitlistedCount} waitlisted` : ''}`,
                },
                {
                  label: 'Deadline',
                  icon: 'hourglass',
                  value: selected.registrationDeadline
                    ? formatDateTime(selected.registrationDeadline)
                    : 'Until it starts',
                },
                {
                  label: 'Price',
                  icon: 'payments',
                  value: selected.isFree ? 'Free' : `$${selected.price}`,
                },
                {
                  label: 'Last edited',
                  icon: 'history',
                  value: formatDateTime(selected.updatedAt),
                },
              ]}
            />

            {selected.description ? (
              <p className="m-0 whitespace-pre-line text-sm text-card-foreground">
                {selected.description}
              </p>
            ) : null}

            <ToggleBlock
              title="Attendees"
              icon="users"
              count={selected.registeredCount + selected.waitlistedCount}
            >
              <EventAttendees key={selected.eventId} eventId={selected.eventId} />
            </ToggleBlock>
          </div>
        ) : null}
      </Drawer>

      {/* Create / edit form. */}
      <Drawer
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.kind === 'edit' ? `Edit ${form.event.title}` : 'New event'}
        size="lg"
        dirty={formDirty}
        busy={saving}
        footer={(requestClose) => (
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={requestClose} disabled={saving}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSubmit} isLoading={saving}>
              {form?.kind === 'edit' ? 'Save changes' : 'Create event'}
            </Button>
          </div>
        )}
      >
        <EventForm
          draft={draft}
          onChange={setDraft}
          errors={errors}
          onClearError={(field) => setErrors((current) => ({ ...current, [field]: undefined }))}
          submitError={submitError}
          disabled={saving}
        />
      </Drawer>

      <ConfirmDialog
        open={confirm === 'cancel' && selected !== null}
        tone="danger"
        title="Cancel this event?"
        message={`${selected?.title ?? 'This event'} is hidden from the public events list.`}
        consequence="Registrations are kept and new sign-ups stop. You can reopen the event later."
        confirmLabel="Cancel event"
        cancelLabel="Keep event"
        statusLabels={{ loading: 'Cancelling…', success: 'Cancelled', error: "Couldn't cancel" }}
        onConfirm={() => (selected ? setActive(selected, false) : undefined)}
        onCancel={() => setConfirm(null)}
      />

      <ConfirmDialog
        open={confirm === 'delete' && selected !== null}
        tone="danger"
        title="Delete this event?"
        message={`${selected?.title ?? 'This event'} and its ${selected ? selected.registeredCount + selected.waitlistedCount : 0} registrations are removed for good.`}
        consequence="This cannot be undone. Cancel the event instead if you want to keep its roster."
        confirmText={selected?.title}
        confirmLabel="Delete event"
        statusLabels={{ loading: 'Deleting…', success: 'Deleted', error: "Couldn't delete" }}
        onConfirm={() => (selected ? handleDelete(selected) : undefined)}
        onCancel={() => setConfirm(null)}
      />
    </NotionPage>
  );
}

export default AdminEventsPage;
