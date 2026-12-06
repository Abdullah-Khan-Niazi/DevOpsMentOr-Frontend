import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { adminEventService } from '../services';
import type { AdminEventListQuery, AttendeeStatus } from '../types';

export function useAdminEvents() {
  const queryClient = useQueryClient();
  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminEvents.listPrefix });

  const create = useMutation({
    mutationFn: (payload: Parameters<typeof adminEventService.createEvent>[0]) =>
      adminEventService.createEvent(payload),
    onSuccess: invalidate,
  });

  const update = useMutation({
    mutationFn: ({
      eventId,
      payload,
    }: {
      eventId: number;
      payload: Parameters<typeof adminEventService.updateEvent>[1];
    }) => adminEventService.updateEvent(eventId, payload),
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (eventId: number) => adminEventService.deleteEvent(eventId),
    onSuccess: invalidate,
  });

  return { create, update, remove };
}

/** `GET /admin/events` page. The key sits under `adminEvents.listPrefix`, so mutations refresh it. */
export function useAdminEventList(query: AdminEventListQuery) {
  return useQuery({
    queryKey: [...QUERY_KEYS.adminEvents.listPrefix, 'list', JSON.stringify(query)],
    queryFn: () => adminEventService.listEvents(query),
    placeholderData: keepPreviousData,
  });
}

export const ATTENDEES_PAGE_SIZE = 20;

export function useAdminEventAttendees(eventId: number, page = 1, status?: AttendeeStatus) {
  return useQuery({
    queryKey: [...QUERY_KEYS.adminEvents.attendees(eventId, page), status ?? 'all'],
    queryFn: () => adminEventService.listAttendees(eventId, page, ATTENDEES_PAGE_SIZE, status),
    enabled: eventId > 0,
    placeholderData: keepPreviousData,
    retry: false,
  });
}
