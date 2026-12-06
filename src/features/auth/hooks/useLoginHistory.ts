import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ApiError } from '@/shared/types';
import { authService } from '../services';
import type { LoginHistoryEntry, LoginHistoryPage } from '../types';

const LOGIN_HISTORY_KEY = ['auth', 'login-history'] as const;

/** Latest 50 sign-ins (legacy, unpaged). */
export function useLoginHistory() {
  return useQuery<LoginHistoryEntry[], ApiError>({
    queryKey: LOGIN_HISTORY_KEY,
    queryFn: () => authService.getLoginHistory(),
  });
}

/** One page of the sign-in history (server-side paging). */
export function useLoginHistoryPage(page: number, pageSize = 20) {
  return useQuery<LoginHistoryPage, ApiError>({
    queryKey: [...LOGIN_HISTORY_KEY, 'page', page, pageSize],
    queryFn: () => authService.getLoginHistoryPage(page, pageSize),
    placeholderData: keepPreviousData,
  });
}
