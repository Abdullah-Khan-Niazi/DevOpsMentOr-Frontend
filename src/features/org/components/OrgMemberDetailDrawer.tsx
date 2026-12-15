import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Button,
  Drawer,
  ErrorState,
  MiddleEllipsis,
  PropertyList,
  Select,
  StatBlocks,
  Truncate,
} from '@/shared/components';
import { QUERY_KEYS, ROUTES } from '@/shared/constants';
import { listAdd, listRemove, mutationStatus, useOptimisticMutation } from '@/shared/hooks';
import { formatDate } from '@/shared/utils';
import { useOrgClasses, useOrgUserDetail } from '../hooks';
import { classService } from '../services';
import type { OrgUserDetailDto } from '../types';
import { OrgMemberDetailSkeleton } from './OrgMemberDetailSkeleton';

type CohortRef = { classId: number; className: string };

interface OrgMemberDetailDrawerProps {
  userId: number | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate?: () => void;
}

export function OrgMemberDetailDrawer({
  userId,
  isOpen,
  onClose,
  onUpdate,
}: OrgMemberDetailDrawerProps) {
  const {
    data: member,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useOrgUserDetail(userId, isOpen && Boolean(userId));

  const classesQuery = useOrgClasses();
  const allCohorts = classesQuery.data?.data ?? [];

  const [selectedCohortToAdd, setSelectedCohortToAdd] = useState<string>('');

  const roleText =
    member?.role === 'org_admin'
      ? 'Organization admin'
      : member?.role === 'professor'
        ? 'Professor'
        : 'Student';

  const unassignedCohorts = allCohorts.filter(
    (c) => !member?.classes.some((mc) => mc.classId === c.classId),
  );

  const detailKey = QUERY_KEYS.org.userDetail(userId ?? 0);
  const afterCohortChange = [
    QUERY_KEYS.org.classes,
    QUERY_KEYS.org.users,
    QUERY_KEYS.org.analytics,
  ];

  // Optimistic: the cohort appears in the member's list at once; Undo takes it back.
  const assignCohort = useOptimisticMutation<CohortRef, void, OrgUserDetailDto>({
    mutationFn: async (cohort) => {
      if (!member) return;
      if (member.role === 'professor')
        await classService.assignProfessor(cohort.classId, member.userId);
      else await classService.enrollStudent(cohort.classId, member.userId);
    },
    queryKey: detailKey,
    apply: (old, cohort) => old && { ...old, classes: listAdd(old.classes, cohort) },
    invalidate: afterCohortChange,
    onSuccess: () => onUpdate?.(),
    // A professor assignment has no inverse API; students can be withdrawn again.
    undoable:
      member && member.role !== 'professor'
        ? {
            message: 'Student enrolled in cohort',
            undo: (cohort) => classService.withdrawStudent(cohort.classId, member.userId),
          }
        : undefined,
  });

  // Optimistic: the cohort leaves the member's list at once; Undo enrolls them again.
  const withdrawCohort = useOptimisticMutation<CohortRef, void, OrgUserDetailDto>({
    mutationFn: async (cohort) => {
      if (member) await classService.withdrawStudent(cohort.classId, member.userId);
    },
    queryKey: detailKey,
    apply: (old, cohort) =>
      old && { ...old, classes: listRemove(old.classes, (c) => c.classId === cohort.classId) },
    invalidate: afterCohortChange,
    onSuccess: () => onUpdate?.(),
    undoable: {
      message: 'Member removed from cohort',
      undo: (cohort) =>
        member ? classService.enrollStudent(cohort.classId, member.userId) : undefined,
    },
  });

  const handleAssignCohort = () => {
    const cohort = allCohorts.find((c) => String(c.classId) === selectedCohortToAdd);
    if (!cohort || !member) return;
    assignCohort.mutate({ classId: cohort.classId, className: cohort.className });
    setSelectedCohortToAdd('');
  };

  const busy = assignCohort.isPending || withdrawCohort.isPending;

  return (
    <Drawer
      open={isOpen && Boolean(userId)}
      onClose={onClose}
      title="Member profile"
      size="lg"
      busy={busy}
      footer={(requestClose) => (
        <Button variant="secondary" onClick={requestClose}>
          Close
        </Button>
      )}
    >
      {isLoading ? (
        <OrgMemberDetailSkeleton />
      ) : isError || !member ? (
        <ErrorState
          message={error?.message ?? 'Failed to load member details.'}
          onRetry={() => void refetch()}
          retrying={isRefetching}
        />
      ) : (
        <div className="space-y-6">
          {/* Member identity */}
          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-(--surface-hover) font-mono text-base font-bold text-card-foreground">
                {(member.fullName || member.username || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <Truncate as="h3" className="text-sm font-bold text-card-foreground">
                  {member.fullName || member.username}
                </Truncate>
                <p className="font-mono text-xs text-muted">
                  <MiddleEllipsis text={member.email} />
                </p>
              </div>
            </div>

            <PropertyList
              items={[
                { label: 'Role', icon: 'person', value: roleText },
                {
                  label: 'Account status',
                  icon: 'check-circle',
                  value: <span className="capitalize">{member.status}</span>,
                },
                {
                  label: 'Country of origin',
                  icon: 'globe',
                  value: member.countryCode ? member.countryCode.toUpperCase() : 'Not recorded',
                },
                {
                  label: 'Joined date',
                  icon: 'calendar',
                  value: <span className="tnum">{formatDate(member.enrolledAt)}</span>,
                },
              ]}
            />
          </section>

          {/* Learning telemetry */}
          <section className="space-y-2">
            <h4 className="text-sm font-semibold text-card-foreground">Learning telemetry</h4>
            <StatBlocks
              items={[
                { label: 'Modules completed', value: member.completedModules },
                { label: 'Quizzes passed', value: member.quizzesPassed },
                { label: 'Lab hours', value: `${member.labHours}h` },
              ]}
            />
          </section>

          {/* Associated cohorts */}
          <div className="space-y-3">
            <h4 className="tnum text-sm font-semibold text-card-foreground">
              Associated cohorts ({member.classes.length})
            </h4>

            {member.classes.length === 0 ? (
              <div className="rounded-md bg-surface/40 p-4 text-center font-mono text-xs text-muted">
                No cohort assignments recorded for this member.
              </div>
            ) : (
              <div className="stagger flex flex-col gap-1 rounded-md">
                {member.classes.map((cls) => (
                  <div
                    key={cls.classId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md p-3 hover:bg-(--surface-hover)"
                  >
                    <div className="min-w-0">
                      <Truncate as="p" className="text-xs font-semibold text-card-foreground">
                        {cls.className}
                      </Truncate>
                      <p className="tnum font-mono text-xs text-muted">Cohort #{cls.classId}</p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Link
                        to={ROUTES.ORG_CLASS_DETAIL.replace(':classId', String(cls.classId))}
                        className="state-layer -mx-1 rounded-sm px-1 font-mono text-xs text-brand-600 hover:text-brand-700 hover:underline"
                        onClick={onClose}
                      >
                        Open
                      </Link>
                      {member.role === 'org_student' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => withdrawCohort.mutate(cls)}
                        >
                          Withdraw
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Add / assign cohort */}
            {member.role !== 'org_admin' && unassignedCohorts.length > 0 && (
              <div className="space-y-2 rounded-md border border-dashed border-border bg-surface/20 p-3">
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-0 grow">
                    <Select
                      size="sm"
                      label={
                        member.role === 'professor'
                          ? 'Assign to another cohort'
                          : 'Enroll in additional cohort'
                      }
                      className="font-mono text-xs"
                      placeholder="Select a cohort to assign…"
                      value={selectedCohortToAdd}
                      onChange={(e) => setSelectedCohortToAdd(e.target.value)}
                      options={unassignedCohorts.map((c) => ({
                        value: String(c.classId),
                        label: `${c.className} (${c.studentCount}/${c.maxStudents})`,
                      }))}
                    />
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={handleAssignCohort}
                    status={mutationStatus(assignCohort)}
                    statusLabels={{
                      loading: 'Assigning…',
                      success: 'Assigned',
                      error: "Couldn't assign",
                    }}
                    disabled={!selectedCohortToAdd}
                  >
                    Assign
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}

export default OrgMemberDetailDrawer;
