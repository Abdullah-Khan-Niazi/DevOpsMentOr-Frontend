import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { useOptimisticMutation } from '@/shared/hooks';
import type { ApiError } from '@/shared/types';
import { adminService } from '../services';
import type { AdminUserDetail, AdminUserListQuery, AuditLogQuery } from '../types';

export function useAdminUsers(query: AdminUserListQuery, enabled = true) {
  const params = JSON.stringify(query);
  return useQuery({
    queryKey: QUERY_KEYS.admin.users(params),
    queryFn: () => adminService.listUsers(query),
    enabled,
  });
}

export function useAdminUserDetail(userId: number, enabled = true) {
  const query = useQuery({
    queryKey: QUERY_KEYS.admin.userDetail(userId),
    queryFn: () => adminService.getUserDetail(userId),
    enabled: enabled && userId > 0,
    retry: false,
  });

  // Account state flips on the page at once; failure restores it. Ban and delete offer Undo.
  const detailKey = QUERY_KEYS.admin.userDetail(userId);
  const refreshUsers = [['admin', 'users']] as const;
  const mark = (patch: Partial<AdminUserDetail>) => (old: AdminUserDetail | undefined) =>
    old && { ...old, ...patch };

  const ban = useOptimisticMutation<string, unknown, AdminUserDetail>({
    mutationFn: (banReason) => adminService.banUser(userId, banReason),
    queryKey: detailKey,
    apply: (old, banReason) => mark({ isBanned: true, banReason })(old),
    invalidate: [...refreshUsers],
    errorMessage: false,
    undoable: { message: 'User banned', undo: () => adminService.unbanUser(userId) },
  });

  const unban = useOptimisticMutation<void, unknown, AdminUserDetail>({
    mutationFn: () => adminService.unbanUser(userId),
    queryKey: detailKey,
    apply: (old) => mark({ isBanned: false, banReason: null })(old),
    invalidate: [...refreshUsers],
    errorMessage: false,
  });

  const remove = useOptimisticMutation<void, unknown, AdminUserDetail>({
    mutationFn: () => adminService.deleteUser(userId),
    queryKey: detailKey,
    apply: (old) => mark({ deletedAt: new Date().toISOString() })(old),
    invalidate: [...refreshUsers],
    errorMessage: false,
    undoable: { message: 'User deleted', undo: () => adminService.restoreUser(userId) },
  });

  const restore = useOptimisticMutation<void, unknown, AdminUserDetail>({
    mutationFn: () => adminService.restoreUser(userId),
    queryKey: detailKey,
    apply: (old) => mark({ deletedAt: null })(old),
    invalidate: [...refreshUsers],
    errorMessage: false,
  });

  return { query, ban, unban, remove, restore };
}

export function useAdminDashboard(options?: { refetchInterval?: number }) {
  return useQuery({
    queryKey: QUERY_KEYS.admin.dashboard,
    queryFn: () => adminService.getDashboard(),
    ...options,
  });
}

export function useAdminAuditLogs(query: AuditLogQuery, enabled = true) {
  const params = JSON.stringify(query);
  return useQuery({
    queryKey: QUERY_KEYS.admin.auditLogs(params),
    queryFn: () => adminService.listAuditLogs(query),
    enabled,
  });
}

export function useAdminAuditMetadata() {
  return useQuery({
    queryKey: ['admin', 'audit-logs', 'metadata'],
    queryFn: () => adminService.getAuditMetadata(),
    staleTime: 60_000,
  });
}

export function useAdminSystemSettings() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEYS.admin.systemSettings,
    queryFn: () => adminService.listSystemSettings(),
  });

  const update = useMutation({
    mutationFn: ({ key, value }: { key: string; value: unknown }) =>
      adminService.updateSystemSetting(key, value),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.systemSettings }),
  });

  return { query, update };
}

export type AdminQueryError = ApiError;

/** Current platform administrators (GET /admin/platform-admins). */
export function usePlatformAdmins() {
  return useQuery({
    queryKey: QUERY_KEYS.admin.platformAdmins,
    queryFn: () => adminService.listPlatformAdmins(),
  });
}

/** Revoke a platform admin, then refresh the list. */
export function useRevokePlatformAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => adminService.revokePlatformAdmin(userId),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.admin.platformAdmins }),
  });
}
