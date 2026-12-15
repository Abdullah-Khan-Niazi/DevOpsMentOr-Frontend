import { useMemo, useState } from 'react';
import {
  Button,
  Checkbox,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorState,
  Icon,
  Input,
  Select,
  Truncate,
  toast,
  type IconName,
} from '@/shared/components';
import { mutationStatus } from '@/shared/hooks';
import { cn, formatDateTime } from '@/shared/utils';
import { ClassAssignmentsPanelSkeleton } from './ClassAssignmentsPanelSkeleton';
import type { AssignmentDeadlineState, ClassAssignmentWithStatsDto } from '../types';
import {
  useClassAssignments,
  useCourseCatalog,
  useCreateAssignment,
  useDeleteAssignment,
  useUpdateAssignment,
} from '../hooks/useAssignments';

const STATE_LABELS: Record<AssignmentDeadlineState, string> = {
  completed: 'Completed',
  overdue: 'Overdue',
  due_soon: 'Due soon',
  on_track: 'On track',
  no_deadline: 'Self-paced',
};

const STATE_CLASSES: Record<AssignmentDeadlineState, string> = {
  completed: 'text-success',
  overdue: 'text-error',
  due_soon: 'text-warning',
  on_track: 'text-muted',
  no_deadline: 'text-muted',
};

const STATE_ICONS: Record<AssignmentDeadlineState, IconName> = {
  completed: 'check-circle',
  overdue: 'error',
  due_soon: 'clock',
  on_track: 'track',
  no_deadline: 'pending',
};

function formatDate(value: string | null): string {
  if (!value) {
    return 'No deadline';
  }
  return formatDateTime(value);
}

function toDateTimeLocal(value: string | null): string {
  if (!value) {
    return '';
  }
  const date = new Date(value);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

interface ClassAssignmentsPanelProps {
  classId: string | number;
  canManage: boolean;
}

/**
 * Cohort course assignments (chaos sprint): assign published courses with an
 * optional deadline, monitor completion, edit deadlines, remove assignments.
 */
export function ClassAssignmentsPanel({ classId, canManage }: ClassAssignmentsPanelProps) {
  const assignmentsQuery = useClassAssignments(classId);
  const catalogQuery = useCourseCatalog(canManage);
  const createAssignment = useCreateAssignment(classId);
  const updateAssignment = useUpdateAssignment(classId);
  const deleteAssignment = useDeleteAssignment(classId);

  const [assignOpen, setAssignOpen] = useState(false);
  const [courseId, setCourseId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [isMandatory, setIsMandatory] = useState(true);
  const [editingDue, setEditingDue] = useState<Record<number, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<ClassAssignmentWithStatsDto | null>(null);

  const assignments = useMemo(() => assignmentsQuery.data ?? [], [assignmentsQuery.data]);
  const courses = catalogQuery.data ?? [];
  const assignedCourseIds = useMemo(
    () => new Set(assignments.map((assignment) => assignment.courseId)),
    [assignments],
  );
  const availableCourses = courses.filter((course) => !assignedCourseIds.has(course.courseId));

  const handleCreate = () => {
    if (!courseId) {
      toast.error('Select a course to assign to this cohort.');
      return;
    }
    const course = courses.find((c) => String(c.courseId) === courseId);
    // Optimistic: close at once; the typed values stay until the server confirms, so a failure
    // (rolled back by the hook, with its error toast) reopens the drawer with the draft intact.
    setAssignOpen(false);
    createAssignment.mutate(
      {
        courseId: Number(courseId),
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        isMandatory,
        courseTitle: course?.title,
        courseSlug: course?.slug,
        courseIsPremium: course?.isPremium,
      },
      {
        onSuccess: (assignment) => {
          toast.success(`${assignment.courseTitle} assigned to this cohort.`);
          setCourseId('');
          setDueDate('');
          setIsMandatory(true);
        },
        onError: () => setAssignOpen(true),
      },
    );
  };

  const handleSaveDue = (assignment: ClassAssignmentWithStatsDto) => {
    const value = editingDue[assignment.assignmentId];
    updateAssignment.mutate(
      {
        assignmentId: assignment.assignmentId,
        payload: { dueDate: value ? new Date(value).toISOString() : null },
      },
      {
        onSuccess: () => {
          setEditingDue((prev) => {
            const next = { ...prev };
            delete next[assignment.assignmentId];
            return next;
          });
        },
      },
    );
  };

  if (assignmentsQuery.isLoading) {
    return <ClassAssignmentsPanelSkeleton />;
  }

  if (assignmentsQuery.isError) {
    return (
      <ErrorState
        message={assignmentsQuery.error?.message ?? 'Unable to load cohort assignments.'}
        onRetry={() => void assignmentsQuery.refetch()}
        retrying={assignmentsQuery.isRefetching}
      />
    );
  }

  return (
    <div className="space-y-6">
      {canManage ? (
        <div className="flex justify-end">
          <Button variant="primary" size="sm" iconName="plus" onClick={() => setAssignOpen(true)}>
            Assign a course
          </Button>
        </div>
      ) : null}

      <Drawer
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title="Assign a course"
        footer={(requestClose) => (
          <>
            <Button variant="secondary" onClick={requestClose}>
              Cancel
            </Button>
            <Button
              onClick={handleCreate}
              status={mutationStatus(createAssignment)}
              statusLabels={{
                loading: 'Assigning…',
                success: 'Assigned',
                error: "Couldn't assign",
              }}
              disabled={!courseId}
            >
              Assign course
            </Button>
          </>
        )}
      >
        <div className="flex flex-col gap-6">
          <Select
            id="assignment-course"
            label="Course"
            value={courseId}
            onChange={(event) => setCourseId(event.target.value)}
            disabled={catalogQuery.isLoading || availableCourses.length === 0}
            placeholder={
              catalogQuery.isLoading
                ? 'Loading courses…'
                : availableCourses.length === 0
                  ? 'Every published course is already assigned'
                  : 'Select a course…'
            }
            options={availableCourses.map((course) => ({
              value: String(course.courseId),
              label: course.title,
            }))}
          />

          <Input
            id="assignment-due"
            type="datetime-local"
            label="Deadline (optional)"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
          />

          <Checkbox
            label="Mandatory"
            checked={isMandatory}
            onChange={(event) => setIsMandatory(event.target.checked)}
          />

          {catalogQuery.isError ? (
            <p className="text-xs text-error">
              The course catalog could not be loaded. Retry before assigning.
            </p>
          ) : null}
        </div>
      </Drawer>

      {assignments.length === 0 ? (
        <EmptyState title="No courses assigned yet" />
      ) : (
        <div className="stagger space-y-6">
          {assignments.map((assignment) => {
            const editing = assignment.assignmentId in editingDue;
            const dueValue = editing
              ? editingDue[assignment.assignmentId]
              : toDateTimeLocal(assignment.dueDate);
            return (
              <section
                key={assignment.assignmentId}
                className={cn('space-y-3 py-1', assignment.assignmentId < 0 && 'opacity-70')}
                aria-busy={assignment.assignmentId < 0 || undefined}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Truncate as="p" className="text-sm font-semibold text-card-foreground">
                      {assignment.courseTitle}
                    </Truncate>
                    <p className="tnum mt-0.5 text-xs text-muted">
                      {formatDate(assignment.dueDate)}
                      {assignment.isMandatory ? ', mandatory' : ', optional'}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 text-xs font-medium',
                      STATE_CLASSES[assignment.state],
                    )}
                  >
                    <Icon name={STATE_ICONS[assignment.state]} size={16} />
                    {STATE_LABELS[assignment.state]}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                  <span className="tnum">
                    {assignment.completedCount} / {assignment.rosterCount} completed
                  </span>
                  {assignment.overdueCount > 0 ? (
                    <span className="tnum text-error">{assignment.overdueCount} overdue</span>
                  ) : null}
                </div>

                {canManage ? (
                  <div className="flex flex-wrap items-end gap-2 pt-3">
                    <Input
                      id={`assignment-due-${assignment.assignmentId}`}
                      type="datetime-local"
                      label="Change deadline"
                      value={dueValue}
                      onChange={(event) =>
                        setEditingDue((prev) => ({
                          ...prev,
                          [assignment.assignmentId]: event.target.value,
                        }))
                      }
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleSaveDue(assignment)}
                      status={
                        updateAssignment.variables?.assignmentId === assignment.assignmentId
                          ? mutationStatus(updateAssignment)
                          : 'idle'
                      }
                      statusLabels={{
                        loading: 'Saving…',
                        success: 'Saved',
                        error: "Couldn't save",
                      }}
                      disabled={assignment.assignmentId < 0}
                    >
                      Save deadline
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={assignment.assignmentId < 0}
                      onClick={() => setDeleteTarget(assignment)}
                    >
                      Remove
                    </Button>
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}

      {deleteTarget ? (
        <ConfirmDialog
          open
          title="Remove assignment"
          message={`Remove "${deleteTarget.courseTitle}" from this cohort? Learners keep their progress, but the course stops appearing on the cohort task board.`}
          confirmLabel="Remove assignment"
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            // Optimistic: the row leaves the list at once; the Undo toast assigns it again.
            deleteAssignment.mutate(deleteTarget);
            setDeleteTarget(null);
          }}
        />
      ) : null}
    </div>
  );
}
