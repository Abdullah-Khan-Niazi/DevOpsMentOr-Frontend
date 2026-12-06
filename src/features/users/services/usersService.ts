import { apiClient } from '@/shared/services';
import type { CreateUserInput, User, UserListPage, UserListParams } from '../types';

export const usersService = {
  async getUsers(params: UserListParams = { page: 1 }): Promise<UserListPage> {
    const { data } = await apiClient.get<{ data: UserListPage }>('/users', { params });
    return data.data;
  },

  async getUserById(id: string): Promise<User> {
    const { data } = await apiClient.get<{ data: User }>(`/users/${id}`);
    return data.data;
  },

  async createUser(payload: CreateUserInput): Promise<User> {
    const { data } = await apiClient.post<{ data: User }>('/users', payload);
    return data.data;
  },
};
