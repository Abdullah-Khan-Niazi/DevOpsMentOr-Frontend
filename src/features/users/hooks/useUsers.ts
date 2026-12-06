import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import type { ApiError } from '@/shared/types';
import { usersService } from '../services';
import type { UserListPage, UserListParams } from '../types';

export function useUsers(params: UserListParams = { page: 1 }) {
  return useQuery<UserListPage, ApiError>({
    queryKey: [...QUERY_KEYS.users.all, JSON.stringify(params)],
    queryFn: () => usersService.getUsers(params),
    placeholderData: keepPreviousData,
  });
}
