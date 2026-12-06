import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { classService, type CreateClassPayload } from '../services';

export function useOrgClasses(
  params?: { search?: string; page?: number; pageSize?: number },
  enabled = true,
) {
  const queryKey = JSON.stringify(params ?? {});
  return useQuery({
    queryKey: [...QUERY_KEYS.org.classes, queryKey],
    queryFn: () => classService.listClasses(params),
    enabled,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useClassDetail(classId: string | number, enabled = true) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEYS.org.classDetail(classId),
    queryFn: () => classService.getClass(classId),
    enabled: enabled && Boolean(classId),
    retry: false,
  });

  const update = useMutation({
    mutationFn: (payload: CreateClassPayload) => classService.updateClass(classId, payload),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classDetail(classId) }),
  });

  const assignProfessor = useMutation({
    mutationFn: (professorUserId: number) => classService.assignProfessor(classId, professorUserId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classDetail(classId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classes });
    },
  });

  return { query, update, assignProfessor };
}

export function useCreateClass() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateClassPayload) => classService.createClass(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classes });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.me });
    },
  });
}

export function useClassRoster(
  classId: string | number,
  params?: { search?: string; page?: number; pageSize?: number },
  enabled = true,
) {
  const queryKey = JSON.stringify(params ?? {});
  return useQuery({
    queryKey: [...QUERY_KEYS.org.roster(classId), queryKey],
    queryFn: () => classService.getRoster(classId, params),
    enabled: enabled && Boolean(classId),
    placeholderData: keepPreviousData,
  });
}

export function useClassInvitations(
  classId: string | number,
  params?: { page?: number; pageSize?: number },
  enabled = true,
) {
  const queryKey = JSON.stringify(params ?? {});
  return useQuery({
    queryKey: [...QUERY_KEYS.org.invitations(classId), queryKey],
    queryFn: () => classService.listInvitations(classId, params),
    enabled: enabled && Boolean(classId),
    placeholderData: keepPreviousData,
  });
}

export function useInviteStudents(classId: string | number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (emails: string[]) => classService.inviteStudents(classId, { emails }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.invitations(classId) });
    },
  });
}

export function useImportStudents(classId: string | number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => classService.importStudents(classId, file),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.invitations(classId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.roster(classId) });
    },
  });
}

export function useWithdrawStudent(classId: string | number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string | number) => classService.withdrawStudent(classId, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.roster(classId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classDetail(classId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classes });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.users });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.me });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.analytics });
    },
  });
}

export function useEnrollStudent(classId: string | number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string | number) => classService.enrollStudent(classId, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.roster(classId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classDetail(classId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classes });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.users });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.me });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.analytics });
    },
  });
}

export function useResendInvitation(classId: string | number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string | number) =>
      classService.resendInvitation(classId, invitationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.invitations(classId) });
    },
  });
}

/** Task 3: mint a reusable join code for the class. */
export function useGenerateJoinCode(classId: string | number) {
  return useMutation({
    mutationFn: () => classService.generateJoinCode(classId),
  });
}

export function useDeleteClass(classId: string | number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => classService.deleteClass(classId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classes });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.classDetail(classId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.roster(classId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.invitations(classId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.users });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.me });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.org.analytics });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.enrollment.myClasses });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.enrollment.myClass() });
    },
  });
}
