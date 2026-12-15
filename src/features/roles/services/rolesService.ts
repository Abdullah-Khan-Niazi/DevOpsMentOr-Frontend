import { apiClient } from '@/shared/services';
import type { Role } from '../types';

interface RoleDto {
  id: number | string;
  roleName: string;
  description: string | null;
  priority?: number;
  permissions: string[];
}

function extractRoleList(payload: unknown): RoleDto[] {
  if (Array.isArray(payload)) return payload as RoleDto[];
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    for (const key of ['data', 'items', 'roles']) {
      const inner = record[key];
      if (Array.isArray(inner)) return inner as RoleDto[];
      if (inner && typeof inner === 'object') {
        const nested = extractRoleList(inner);
        if (nested.length > 0) return nested;
      }
    }
  }
  return [];
}

export const rolesService = {
  /**
   * GET /roles returns `{ data: { items: RoleDto[] } }` (older builds: `{ data: RoleDto[] }`).
   * Tolerates every known envelope and maps the backend `roleName` to `name`.
   */
  async getRoles(): Promise<Role[]> {
    const { data } = await apiClient.get<unknown>('/roles');
    return extractRoleList(data).map((role) => ({
      id: String(role.id),
      name: role.roleName,
      description: role.description ?? '',
      priority: role.priority ?? 0,
      permissions: role.permissions ?? [],
    }));
  },
};
