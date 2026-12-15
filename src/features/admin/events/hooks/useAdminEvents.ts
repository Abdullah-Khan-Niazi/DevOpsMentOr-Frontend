import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { useOptimisticPaged } from '../../hooks/useOptimisticPaged';
import { adminEventService } from '../services';
import type { AdminEventListDto, AdminEventListQuery, AttendeeStatus } from '../types';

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

  // The row leaves every cached page at once; failure restores it (the confirm dialog reports why).
  const remove = useOptimisticPaged<number, unknown, AdminEventListDto>({
    mutationFn: (eventId) => adminEventService.deleteEvent(eventId),
    queryKey: [...QUERY_KEYS.adminEvents.listPrefix, 'list'],
    invalidate: [QUERY_KEYS.adminEvents.listPrefix],
    apply: (old, eventId) =>
      Array.isArray(old?.data)
        ? {
            ...old,
            data: old.data.filter((e) => e.eventId !== eventId),
            total: Math.max(0, old.total - 1),
          }
        : old,
    errorMessage: false,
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
