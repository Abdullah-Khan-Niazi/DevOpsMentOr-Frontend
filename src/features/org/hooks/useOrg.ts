import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { OrgUserListParams } from '../types';
import { QUERY_KEYS } from '@/shared/constants';
import { refreshAuthSession } from '@/features/auth/utils/refreshAuthSession';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { useOptimisticMutation } from '@/shared/hooks';
import { orgService, type CreateOrgPayload, type UpdateMyOrgPayload } from '../services';
import type { MyOrgDto } from '../types';

export function useCreateOrg() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateOrgPayload) => orgService.createOrg(payload),
    onSuccess: async () => {
      await refreshAuthSession();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.me }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.memberships }),
        queryClient.invalidateQueries({ queryKey: ['auth', 'me'] }),
      ]);
    },
  });
}

/** Multi-org: all active memberships for the signed-in user. */
export function useMyMemberships(enabled = true) {
  // The shell mounts above the auth guard: never call the API before there is a session.
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: QUERY_KEYS.org.memberships,
    queryFn: () => orgService.listMyMemberships(),
    retry: false,
    enabled: enabled && isAuthenticated,
  });
}

/** Multi-org: switch the active organization (validated server-side). */
export function useSwitchOrg() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (organizationId: number) => orgService.switchOrg(organizationId),
    onSuccess: async () => {
      await refreshAuthSession();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.me }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.memberships }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classes }),
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.users }),
      ]);
    },
  });
}

export function useMyOrg(enabled = true) {
  const query = useQuery({
    queryKey: QUERY_KEYS.org.me,
    queryFn: () => orgService.getMyOrg(),
    retry: false,
    enabled,
  });

  // Optimistic: saved values show at once and roll back on failure. The form shows the server
  // error inline, so the hook's own error toast is off.
  const update = useOptimisticMutation<UpdateMyOrgPayload, MyOrgDto, MyOrgDto>({
    mutationFn: (payload) => orgService.updateMyOrg(payload),
    queryKey: QUERY_KEYS.org.me,
    apply: (old, payload) => old && { ...old, ...payload },
    errorMessage: false,
  });

  const setEmailDomain = useOptimisticMutation<string | null, { domain: string | null }, MyOrgDto>({
    mutationFn: (emailDomain) => orgService.setEmailDomain(emailDomain),
    queryKey: QUERY_KEYS.org.me,
    apply: (old, emailDomain) => old && { ...old, emailDomain },
    errorMessage: false,
  });

  return { query, update, setEmailDomain };
}

export function useOrgProfessors(enabled = true) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEYS.org.professors,
    queryFn: () => orgService.listProfessors(),
    enabled,
  });

  const invite = useMutation({
    mutationFn: (email: string) => orgService.inviteProfessor({ email }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.professors }),
  });

  return { query, invite };
}

export function useOrgUsers(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.org.users,
    queryFn: () => orgService.listOrgUsers(),
    enabled,
  });
}

/** One page of the org member directory (server-side paging, filters and sort). */
export function useOrgUsersPage(params: OrgUserListParams) {
  return useQuery({
    queryKey: [...QUERY_KEYS.org.users, 'page', JSON.stringify(params)] as const,
    queryFn: () => orgService.listOrgUsersPage(params),
    placeholderData: keepPreviousData,
  });
}

export function useOrgUserDetail(userId: number | string | null, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.org.userDetail(userId ?? 0),
    queryFn: () => orgService.getOrgUserDetail(userId!),
    enabled: Boolean(userId) && enabled,
  });
}

export function useMyOrgAnalytics(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.org.analytics,
    queryFn: () => orgService.getMyOrgAnalytics(),
    enabled,
  });
}

export type { UpdateMyOrgPayload } from '../services';
