import { apiClient } from '@/shared/services';
import type { Role } from '../types';

interface RoleDto {
  id: number | string;
  roleName: string;
  description: string | null;
  priority?: number;
  permissions: string[];
}

export const rolesService = {
  /** GET /roles returns `{ data: RoleDto[] }`; map the backend `roleName` to `name`. */
  async getRoles(): Promise<Role[]> {
    const { data } = await apiClient.get<{ data: RoleDto[] }>('/roles');
    return (data.data ?? []).map((role) => ({
      id: String(role.id),
      name: role.roleName,
      description: role.description ?? '',
      priority: role.priority ?? 0,
      permissions: role.permissions ?? [],
    }));
  },
};
