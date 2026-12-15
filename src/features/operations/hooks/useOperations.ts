import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { useOptimisticMutation } from '@/shared/hooks';
import { operationsService } from '../services';
import type { EventDto, EventListDto, EventRegistrationStatus } from '../types';

export function useEvents(page = 1, upcomingOnly = true) {
  return useQuery({
    queryKey: QUERY_KEYS.events.list(page, upcomingOnly),
    queryFn: () => operationsService.listEvents(page, 12, upcomingOnly),
    // Keep the previous page on screen while a new filter loads (inline pending, no skeleton).
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Optimistic list patch for one event: every other row keeps its reference. */
function patchEvent(old: EventListDto | undefined, eventId: number, patch: Partial<EventDto>) {
  return old
    ? {
        ...old,
        data: old.data.map((event) => (event.eventId === eventId ? { ...event, ...patch } : event)),
      }
    : old;
}

/**
 * Register for an event. The row flips to "registered" (or "waitlisted" when the event is full)
 * at once; a failed request restores it. `page` / `upcomingOnly` pick the visible list cache.
 */
export function useRegisterEvent(page = 1, upcomingOnly = true) {
  return useOptimisticMutation<number, { status: 'registered' | 'waitlisted' }, EventListDto>({
    mutationFn: (eventId) => operationsService.register(eventId),
    queryKey: QUERY_KEYS.events.list(page, upcomingOnly),
    apply: (old, eventId) => {
      const target = old?.data.find((event) => event.eventId === eventId);
      const status: EventRegistrationStatus = target?.isFull ? 'waitlisted' : 'registered';
      return patchEvent(old, eventId, { registrationStatus: status, isRegistered: true });
    },
    invalidate: [QUERY_KEYS.events.listPrefix],
    errorMessage: false,
  });
}

/** Cancel a registration: the row reverts to "Register" at once and is restored on failure. */
export function useCancelRegistration(page = 1, upcomingOnly = true) {
  return useOptimisticMutation<number, unknown, EventListDto>({
    mutationFn: (eventId) => operationsService.cancelRegistration(eventId),
    queryKey: QUERY_KEYS.events.list(page, upcomingOnly),
    apply: (old, eventId) =>
      patchEvent(old, eventId, { registrationStatus: null, isRegistered: false }),
    invalidate: [QUERY_KEYS.events.listPrefix],
    errorMessage: false,
  });
}

export function useFileDownload() {
  return useMutation({
    mutationFn: (fileId: number) => operationsService.getDownloadUrl(fileId),
  });
}

export type { EventDto };
