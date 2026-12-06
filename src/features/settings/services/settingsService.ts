import { apiClient } from '@/shared/services';
import type { UpdateMySettingsInput, UserSetting } from '../types';

export const settingsService = {
  /** USR-08 */
  async getMySettings(): Promise<UserSetting[]> {
    const { data } = await apiClient.get<{ data: UserSetting[] }>('/users/me/settings');
    return data.data;
  },

  /** USR-09 */
  async updateMySettings(payload: UpdateMySettingsInput): Promise<UserSetting[]> {
    const { data } = await apiClient.patch<{ data: UserSetting[] }>('/users/me/settings', payload);
    return data.data;
  },
};
