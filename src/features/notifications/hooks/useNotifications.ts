import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { useOptimisticMutation } from '@/shared/hooks';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { notificationService } from '../services';
import type { NotificationPreferenceDto, PaginatedNotifications } from '../types';

export function useInbox(page = 1, unreadOnly = false) {
  return useQuery({
    queryKey: QUERY_KEYS.notifications.inbox(page, unreadOnly),
    queryFn: () => notificationService.getInbox(page, 20, unreadOnly),
    retry: false,
  });
}

/** SCR-F8-01 bell badge: newest-unread probe for the unread count badge. */
export function useUnreadCount() {
  return useQuery({
    queryKey: QUERY_KEYS.notifications.unreadCount,
    queryFn: () => notificationService.getInbox(1, 1, true),
    select: (inbox) => inbox.unreadCount,
    retry: false,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });
}

type InboxSnapshot = Array<[readonly unknown[], PaginatedNotifications | undefined]>;

/**
 * Inbox mutation with an optimistic cache patch. Every cached inbox page (and the bell's unread
 * probe, which shares the `inboxPrefix`) is patched at once; a failed request restores the
 * snapshot and the caller's `onError` shows the toast. `unreadCount` is kept in step everywhere.
 */
function useInboxMutation<TVars>(
  mutationFn: (vars: TVars) => Promise<void>,
  patch: (data: PaginatedNotifications, vars: TVars, wasUnread: boolean) => PaginatedNotifications,
  findNotification?: (vars: TVars) => number | null,
) {
  const queryClient = useQueryClient();
  return useMutation<void, unknown, TVars, { snapshot: InboxSnapshot }>({
    mutationFn,
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEYS.notifications.inboxPrefix });
      const snapshot = queryClient.getQueriesData<PaginatedNotifications>({
        queryKey: QUERY_KEYS.notifications.inboxPrefix,
      });
      const id = findNotification?.(vars) ?? null;
      const wasUnread =
        id === null
          ? true
          : snapshot.some(([, data]) =>
              data?.data.some((item) => item.notificationId === id && !item.isRead),
            );
      queryClient.setQueriesData<PaginatedNotifications>(
        { queryKey: QUERY_KEYS.notifications.inboxPrefix },
        (old) => (old ? patch(old, vars, wasUnread) : old),
      );
      return { snapshot };
    },
    onError: (_error, _vars, context) => {
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.notifications.inboxPrefix }),
  });
}

export function useMarkRead() {
  return useInboxMutation<number>(
    (notificationId) => notificationService.markRead(notificationId),
    (data, id, wasUnread) => ({
      ...data,
      unreadCount: wasUnread ? Math.max(0, data.unreadCount - 1) : data.unreadCount,
      data: data.data.map((item) =>
        item.notificationId === id ? { ...item, isRead: true } : item,
      ),
    }),
    (id) => id,
  );
}

export function useMarkAllRead() {
  return useInboxMutation<void>(
    () => notificationService.markAllRead(),
    (data) => ({
      ...data,
      unreadCount: 0,
      data: data.data.map((item) => (item.isRead ? item : { ...item, isRead: true })),
    }),
  );
}

export function useDismissNotification() {
  return useInboxMutation<number>(
    (notificationId) => notificationService.dismiss(notificationId),
    (data, id, wasUnread) => {
      const present = data.data.some((item) => item.notificationId === id);
      return {
        ...data,
        total: present ? Math.max(0, data.total - 1) : data.total,
        unreadCount: wasUnread ? Math.max(0, data.unreadCount - 1) : data.unreadCount,
        data: data.data.filter((item) => item.notificationId !== id),
      };
    },
    (id) => id,
  );
}

export function useNotificationPreferences() {
  return useQuery({
    queryKey: QUERY_KEYS.notifications.preferences,
    queryFn: () => notificationService.getPreferences(),
    retry: false,
  });
}

/** Optimistic: the toggled channel flips at once; a failed save puts it back (the caller owns the message). */
export function useUpdateNotificationPreference() {
  return useOptimisticMutation<
    Parameters<typeof notificationService.updatePreference>[0],
    unknown,
    NotificationPreferenceDto[]
  >({
    mutationFn: (payload) => notificationService.updatePreference(payload),
    queryKey: QUERY_KEYS.notifications.preferences,
    apply: (old, payload) =>
      old?.map((preference) =>
        preference.type === payload.type ? { ...preference, ...payload } : preference,
      ),
    errorMessage: false,
  });
}

export function usePublishedAnnouncements() {
  // The shell mounts above the auth guard: never call the API before there is a session.
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: QUERY_KEYS.announcements.published,
    queryFn: () => notificationService.listAnnouncements(),
    retry: false,
    enabled: isAuthenticated,
  });
}

export function useMarkAnnouncementRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (announcementId: number) =>
      notificationService.markAnnouncementRead(announcementId),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.announcements.published }),
  });
}
