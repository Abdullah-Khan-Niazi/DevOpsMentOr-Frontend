import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { listUpdate, useOptimisticMutation } from '@/shared/hooks';
import { useOptimisticQueries } from '@/shared/hooks/useOptimisticQueries';
import { classService, type CreateClassPayload } from '../services';
import type { ClassDetailDto, InvitationDto, PaginatedInvitationsDto, RosterDto } from '../types';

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
  const query = useQuery({
    queryKey: QUERY_KEYS.org.classDetail(classId),
    queryFn: () => classService.getClass(classId),
    enabled: enabled && Boolean(classId),
    retry: false,
  });

  // Optimistic: the title / settings reflect the edit at once; a failed save restores the snapshot.
  // The class detail entry is keyed exactly (`['org','classes',id]`), which is also the roster prefix,
  // so the optimistic write goes through the exact-key hook.
  const update = useOptimisticMutation<CreateClassPayload, unknown, ClassDetailDto>({
    mutationFn: (payload) => classService.updateClass(classId, payload),
    queryKey: QUERY_KEYS.org.classDetail(classId),
    apply: (old, payload) =>
      old && {
        ...old,
        className: payload.className ?? old.className,
        description: payload.description === undefined ? old.description : payload.description,
        maxStudents: payload.maxStudents ?? old.maxStudents,
      },
    invalidate: [QUERY_KEYS.org.classes],
  });

  const assignProfessor = useOptimisticMutation<number, unknown, ClassDetailDto>({
    mutationFn: (professorUserId) => classService.assignProfessor(classId, professorUserId),
    queryKey: QUERY_KEYS.org.classDetail(classId),
    apply: (old, professorUserId) => old && { ...old, professorUserId },
    invalidate: [QUERY_KEYS.org.classes],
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

const ROSTER_SIDE_EFFECTS = (classId: string | number) => [
  QUERY_KEYS.org.classDetail(classId),
  QUERY_KEYS.org.classes,
  QUERY_KEYS.org.users,
  QUERY_KEYS.org.me,
  QUERY_KEYS.org.analytics,
];

/** Optimistic: the row flips to "Withdrawn" at once; Undo re-enrolls the student. */
export function useWithdrawStudent(classId: string | number) {
  return useOptimisticQueries<string | number, unknown, RosterDto>({
    mutationFn: (userId) => classService.withdrawStudent(classId, userId),
    queryKey: QUERY_KEYS.org.roster(classId),
    apply: (old, userId) => ({
      ...old,
      data: listUpdate(
        old.data,
        (s) => s.userId === Number(userId),
        (s) => ({ ...s, isActive: false }),
      ),
    }),
    invalidate: ROSTER_SIDE_EFFECTS(classId),
    undoable: {
      message: 'Student withdrawn',
      undo: (userId) => classService.enrollStudent(classId, userId),
    },
  });
}

export interface EnrollStudentInput {
  userId: number;
  fullName: string | null;
  email: string;
}

/** Optimistic: the student appears in the roster at once (or flips back to Active); Undo withdraws. */
export function useEnrollStudent(classId: string | number) {
  return useOptimisticQueries<EnrollStudentInput, void, RosterDto>({
    mutationFn: (student) => classService.enrollStudent(classId, student.userId),
    queryKey: QUERY_KEYS.org.roster(classId),
    apply: (old, student) => {
      const exists = old.data.some((s) => s.userId === student.userId);
      return {
        ...old,
        total: exists ? old.total : old.total + 1,
        data: exists
          ? listUpdate(
              old.data,
              (s) => s.userId === student.userId,
              (s) => ({ ...s, isActive: true }),
            )
          : [
              {
                userId: student.userId,
                fullName: student.fullName,
                email: student.email,
                enrolledAt: new Date().toISOString(),
                isActive: true,
              },
              ...old.data,
            ],
      };
    },
    invalidate: ROSTER_SIDE_EFFECTS(classId),
    undoable: {
      message: 'Student enrolled in cohort',
      undo: (student) => classService.withdrawStudent(classId, student.userId),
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

/** Optimistic: the invitation flips to "Revoked" at once; rolls back with an error toast on failure. */
export function useRevokeInvitation(classId: string | number) {
  return useOptimisticQueries<string | number, unknown, PaginatedInvitationsDto>({
    mutationFn: (invitationId) => classService.revokeInvitation(classId, invitationId),
    queryKey: QUERY_KEYS.org.invitations(classId),
    apply: (old, invitationId) => ({
      ...old,
      data: listUpdate(
        old.data,
        (i: InvitationDto) => i.invitationId === Number(invitationId),
        (i) => ({ ...i, status: 'declined' as const }),
      ),
    }),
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
