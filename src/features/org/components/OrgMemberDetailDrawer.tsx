import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Drawer, ErrorState, Select, toast } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useOrgClasses, useOrgUserDetail } from '../hooks';
import { classService } from '../services';
import { OrgMemberDetailSkeleton } from './OrgMemberDetailSkeleton';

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
  const [isAssigning, setIsAssigning] = useState(false);
  const [withdrawingCohortId, setWithdrawingCohortId] = useState<number | null>(null);

  const roleText =
    member?.role === 'org_admin'
      ? 'Organization admin'
      : member?.role === 'professor'
        ? 'Professor'
        : 'Student learner';

  const unassignedCohorts = allCohorts.filter(
    (c) => !member?.classes.some((mc) => mc.classId === c.classId),
  );

  const handleAssignCohort = async () => {
    if (!selectedCohortToAdd || !member) return;
    setIsAssigning(true);
    const cohortId = Number(selectedCohortToAdd);

    try {
      if (member.role === 'professor') {
        await classService.assignProfessor(cohortId, member.userId);
        toast.success('Professor assigned to cohort successfully.');
      } else {
        await classService.enrollStudent(cohortId, member.userId);
        toast.success('Student enrolled in cohort successfully.');
      }
      setSelectedCohortToAdd('');
      void refetch();
      void classesQuery.refetch();
      onUpdate?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to assign cohort.';
      toast.error(msg);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleWithdrawFromCohort = async (cohortId: number) => {
    if (!member) return;
    setWithdrawingCohortId(cohortId);
    try {
      await classService.withdrawStudent(cohortId, member.userId);
      toast.success('Member removed from cohort successfully.');
      void refetch();
      void classesQuery.refetch();
      onUpdate?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to withdraw from cohort.';
      toast.error(msg);
    } finally {
      setWithdrawingCohortId(null);
    }
  };

  const busy = isAssigning || withdrawingCohortId !== null;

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
          <Card className="space-y-3 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-surface font-mono text-base font-bold text-card-foreground">
                {(member.fullName || member.username || 'U').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-card-foreground">
                  {member.fullName || member.username}
                </h3>
                <p className="truncate font-mono text-xs text-muted">{member.email}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 text-xs">
              <div>
                <span className="block text-muted">Role</span>
                <span className="font-mono font-medium text-card-foreground">{roleText}</span>
              </div>
              <div>
                <span className="block text-muted">Account status</span>
                <span className="font-mono text-card-foreground capitalize">{member.status}</span>
              </div>
              <div>
                <span className="block text-muted">Country of origin</span>
                <span className="font-mono text-card-foreground">
                  {member.countryCode ? member.countryCode.toUpperCase() : 'Not recorded'}
                </span>
              </div>
              <div>
                <span className="block text-muted">Joined date</span>
                <span className="font-mono text-card-foreground">
                  {new Date(member.enrolledAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </Card>

          {/* Learning telemetry */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-card-foreground">Learning telemetry</h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <Card className="p-3 text-center">
                <div className="font-mono text-2xl font-bold text-card-foreground">
                  {member.completedModules}
                </div>
                <div className="mt-0.5 text-xs text-muted">Modules completed</div>
              </Card>
              <Card className="p-3 text-center">
                <div className="font-mono text-2xl font-bold text-card-foreground">
                  {member.quizzesPassed}
                </div>
                <div className="mt-0.5 text-xs text-muted">Quizzes passed</div>
              </Card>
              <Card className="p-3 text-center">
                <div className="font-mono text-2xl font-bold text-card-foreground">
                  {member.labHours}h
                </div>
                <div className="mt-0.5 text-xs text-muted">Lab hours</div>
              </Card>
            </div>
          </div>

          {/* Associated cohorts */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-card-foreground">
              Associated cohorts ({member.classes.length})
            </h4>

            {member.classes.length === 0 ? (
              <div className="rounded-md bg-surface/40 p-4 text-center font-mono text-xs text-muted">
                No cohort assignments recorded for this member.
              </div>
            ) : (
              <div className="flex flex-col gap-1 rounded-md">
                {member.classes.map((cls) => (
                  <div
                    key={cls.classId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md p-3 hover:bg-(--surface-hover)"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-card-foreground">{cls.className}</p>
                      <p className="font-mono text-xs text-muted">Cohort #{cls.classId}</p>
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
                          isLoading={withdrawingCohortId === cls.classId}
                          disabled={withdrawingCohortId !== null}
                          onClick={() => handleWithdrawFromCohort(cls.classId)}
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
                    isLoading={isAssigning}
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
