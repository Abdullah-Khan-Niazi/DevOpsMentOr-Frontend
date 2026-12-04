import { useAuthStore } from '@/features/auth/stores/authStore';

/** True when the signed-in user holds `permission` (for example `'curriculum:manage'`). */
export function usePermission(permission: string): boolean {
  return useAuthStore((state) => state.user?.permissions?.includes(permission) ?? false);
}
