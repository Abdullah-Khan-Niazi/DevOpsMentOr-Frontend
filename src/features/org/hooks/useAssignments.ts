import { useQuery } from '@tanstack/react-query';
import { listAdd, listRemove, listUpdate, useOptimisticMutation } from '@/shared/hooks';
import type { ClassAssignmentWithStatsDto } from '../types';
import {
  assignmentService,
  type CreateAssignmentPayload,
  type UpdateAssignmentPayload,
} from '../services/assignmentService';

/** Local to the org feature: assignments are class-scoped read models. */
const assignmentKeys = {
  forClass: (classId: string | number) =>
    ['org', 'classes', String(classId), 'assignments'] as const,
  courses: ['curriculum', 'courses'] as const,
};

export function useClassAssignments(classId: string | number, enabled = true) {
  return useQuery({
    queryKey: assignmentKeys.forClass(classId),
    queryFn: () => assignmentService.listForClass(classId),
    enabled,
    retry: false,
  });
}

export function useCourseCatalog(enabled = true) {
  return useQuery({
    queryKey: assignmentKeys.courses,
    queryFn: () => assignmentService.listCourses(),
    enabled,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}

export interface CreateAssignmentInput extends CreateAssignmentPayload {
  /** Display data for the optimistic row (from the course catalog). */
  courseTitle?: string;
  courseSlug?: string;
  courseIsPremium?: boolean;
}

/** Optimistic: the course shows up in the cohort's list at once (marked pending) and is replaced by the server row. */
export function useCreateAssignment(classId: string | number) {
  return useOptimisticMutation<
    CreateAssignmentInput,
    ClassAssignmentWithStatsDto,
    ClassAssignmentWithStatsDto[]
  >({
    mutationFn: ({ courseId, dueDate, isMandatory }) =>
      assignmentService.create(classId, { courseId, dueDate, isMandatory }),
    queryKey: assignmentKeys.forClass(classId),
    apply: (old, input) => {
      const row: ClassAssignmentWithStatsDto = {
        assignmentId: -Date.now(),
        classId: Number(classId),
        courseId: input.courseId,
        courseTitle: input.courseTitle ?? 'Course',
        courseSlug: input.courseSlug ?? '',
        courseIsPremium: input.courseIsPremium ?? false,
        assignedBy: 0,
        assignedAt: new Date().toISOString(),
        dueDate: input.dueDate ?? null,
        isMandatory: input.isMandatory ?? true,
        rosterCount: 0,
        completedCount: 0,
        overdueCount: 0,
        state: input.dueDate ? 'on_track' : 'no_deadline',
      };
      return listAdd(old, row);
    },
  });
}

/** Optimistic: the new deadline shows at once; a failed save restores the previous one. */
export function useUpdateAssignment(classId: string | number) {
  return useOptimisticMutation<
    { assignmentId: number; payload: UpdateAssignmentPayload },
    unknown,
    ClassAssignmentWithStatsDto[]
  >({
    mutationFn: (input) => assignmentService.update(classId, input.assignmentId, input.payload),
    queryKey: assignmentKeys.forClass(classId),
    apply: (old, { assignmentId, payload }) =>
      old &&
      listUpdate(
        old,
        (a) => a.assignmentId === assignmentId,
        (a) => ({
          ...a,
          dueDate: payload.dueDate === undefined ? a.dueDate : payload.dueDate,
          isMandatory: payload.isMandatory ?? a.isMandatory,
        }),
      ),
  });
}

/** Optimistic: the assignment disappears at once; Undo assigns the course again with the same deadline. */
export function useDeleteAssignment(classId: string | number) {
  return useOptimisticMutation<ClassAssignmentWithStatsDto, void, ClassAssignmentWithStatsDto[]>({
    mutationFn: (assignment) => assignmentService.remove(classId, assignment.assignmentId),
    queryKey: assignmentKeys.forClass(classId),
    apply: (old, assignment) =>
      old && listRemove(old, (a) => a.assignmentId === assignment.assignmentId),
    undoable: {
      message: 'Assignment removed from this cohort',
      undo: (assignment) =>
        assignmentService.create(classId, {
          courseId: assignment.courseId,
          dueDate: assignment.dueDate,
          isMandatory: assignment.isMandatory,
        }),
    },
  });
}

export function useMyClassAssignments(classId: number | null) {
  return useQuery({
    queryKey: [...assignmentKeys.courses, 'mine', classId],
    queryFn: () => assignmentService.listMine(classId ?? undefined),
    enabled: classId !== null,
    retry: false,
  });
}
