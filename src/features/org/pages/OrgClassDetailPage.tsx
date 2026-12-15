import { useState, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Button,
  Callout,
  NotionPage,
  NotionTitle,
  PropertyList,
  StatBlocks,
  DataToolbar,
  ConfirmDialog,
  CopyButton,
  Drawer,
  ErrorState,
  Input,
  LoadingState,
  Pagination,
  SearchInput,
  Select,
  TabPanel,
  TabSwitcher,
  type TabSwitcherItem,
  Textarea,
  toast,
} from '@/shared/components';
import { QUERY_KEYS, ROUTES } from '@/shared/constants';
import { mutationStatus, useUrlState } from '@/shared/hooks';
import { useAuthStore } from '@/features/auth/stores/authStore';
import {
  ActivityLogTable,
  CourseProgressCard,
  ModuleBreakdownTable,
  ModuleProgressSummaryRow,
  StudentProgressTable,
  studentStatus,
  studentStatusRank,
  type SortKey,
} from '@/features/progress/components';
import { useClassStudents, useStudentDetail } from '@/features/progress/hooks';
import {
  useClassDetail,
  useClassInvitations,
  useClassRoster,
  useDeleteClass,
  useEnrollStudent,
  useGenerateJoinCode,
  useOrgProfessors,
  useOrgUsers,
  useResendInvitation,
  useRevokeInvitation,
  useWithdrawStudent,
} from '../hooks';
import {
  ClassRosterTable,
  InvitationStatusTable,
  OrgInviteDrawer,
  ProfessorAssignmentSelector,
} from '../components';
import { ClassAssignmentsPanel } from '../components/ClassAssignmentsPanel';
import { classService } from '../services';
import type { ClassDetailDto, ClassJoinCodeDto, InvitationDto } from '../types';
import { formatDate, formatDateTime, pluralize } from '@/shared/utils';

const CLASS_TAB_IDS = [
  'overview',
  'students',
  'progress',
  'assignments',
  'invitations',
  'settings',
] as const;
type ClassTab = (typeof CLASS_TAB_IDS)[number];

const CLASS_TAB_ITEMS: ReadonlyArray<TabSwitcherItem<ClassTab>> = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'students', label: 'Students', icon: 'users' },
  { id: 'progress', label: 'Progress', icon: 'chart' },
  { id: 'assignments', label: 'Assignments', icon: 'checklist' },
  { id: 'invitations', label: 'Invitations', icon: 'email' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];
const ROSTER_PAGE_SIZE = 20;
const INVITES_PAGE_SIZE = 20;
const PROGRESS_PAGE_SIZE = 20;

function lastActiveLabel(value: string | null): string {
  return formatDate(value, 'Never');
}

function sortStudents<
  T extends {
    fullName: string | null;
    progressPercentage: number;
    completedLessonCount: number;
    totalLessons: number;
    labsCompleted: number;
    lastActiveAt: string | null;
  },
>(students: T[], sort: SortKey): T[] {
  const sorted = [...students];
  const direction = sort.direction === 'asc' ? 1 : -1;
  sorted.sort((a, b) => {
    if (sort.column === 'fullName') {
      return (
        (a.fullName ?? 'Unnamed student').localeCompare(b.fullName ?? 'Unnamed student') * direction
      );
    }
    if (sort.column === 'lastActiveAt') {
      const av = a.lastActiveAt ? new Date(a.lastActiveAt).getTime() : -1;
      const bv = b.lastActiveAt ? new Date(b.lastActiveAt).getTime() : -1;
      return (av - bv) * direction;
    }
    if (sort.column === 'status') {
      return (studentStatusRank(a) - studentStatusRank(b)) * direction;
    }
    return (a[sort.column] - b[sort.column]) * direction;
  });
  return sorted;
}

interface ClassSettingsCardProps {
  klass: ClassDetailDto;
  canManage: boolean;
  update: ReturnType<typeof useClassDetail>['update'];
}

/**
 * Mounted fresh whenever the settings tab or class changes, so its editable
 * draft is initialized from server data without a state-syncing effect.
 */
function ClassSettingsCard({ klass, canManage, update }: ClassSettingsCardProps) {
  const [editName, setEditName] = useState(klass.className);
  const [editDesc, setEditDesc] = useState(klass.description ?? '');
  const [editMax, setEditMax] = useState(String(klass.maxStudents));

  const resetEdit = () => {
    setEditName(klass.className);
    setEditDesc(klass.description ?? '');
    setEditMax(String(klass.maxStudents));
  };

  const saveEdit = () => {
    if (!editName.trim()) {
      toast.error('Cohort name is required.');
      return;
    }
    update.mutate({
      className: editName.trim(),
      description: editDesc.trim() || null,
      maxStudents: editMax ? Number(editMax) : undefined,
    });
  };

  return (
    <section className="grid max-w-3xl gap-5">
      <h3 className="m-0 text-base font-semibold text-card-foreground">Cohort settings</h3>

      {canManage ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Cohort name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              required
            />
            <Input label="Cohort identifier" value={klass.slug} readOnly />
          </div>

          <Textarea
            id="cohort-desc"
            label="Description"
            rows={3}
            mono
            placeholder="Brief description of this cohort's learning schedule or curriculum goals…"
            value={editDesc}
            onChange={(e) => setEditDesc(e.target.value)}
          />

          <div className="max-w-xs">
            <Input
              label="Student capacity ceiling"
              type="number"
              min={1}
              className="tnum"
              value={editMax}
              onChange={(e) => setEditMax(e.target.value)}
            />
          </div>

          <div className="pt-2 flex items-center gap-3">
            <Button
              variant="primary"
              onClick={saveEdit}
              status={mutationStatus(update)}
              statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
              onStatusSettled={() => update.reset()}
              disabled={!editName.trim()}
            >
              Save changes
            </Button>
            <Button variant="ghost" onClick={resetEdit}>
              Reset
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted">You do not have permission to edit this cohort.</p>
      )}
    </section>
  );
}

/** F3 contract §10 SCR-F3-06: Unified class detail with smooth inline tabs. */
export function OrgClassDetailPage() {
  const { classId = '' } = useParams<{ classId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const backState = location.state as { fromUrl?: string } | undefined;

  const handleBack = () => {
    if (backState?.fromUrl) {
      navigate(backState.fromUrl);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(ROUTES.ORG_CLASSES);
    }
  };

  const user = useAuthStore((state) => state.user);
  const permissions = user?.permissions ?? [];
  const roles = user?.roles ?? [];
  const isPrivileged =
    roles.includes('platform_admin') || roles.includes('org_admin') || roles.includes('admin');

  const canManage =
    isPrivileged ||
    permissions.some((p) =>
      [
        'org:classes:manage',
        'class:manage',
        'org:manage',
        'platform.organizations.manage',
      ].includes(p),
    );
  const canManageOrg =
    isPrivileged ||
    permissions.some((p) => ['org:manage', 'platform.organizations.manage'].includes(p));
  const canInvite =
    isPrivileged ||
    permissions.some((p) =>
      ['class:students:invite', 'org:students:invite', 'org:professors:invite'].includes(p),
    );

  const isInviteDrawerOpen = searchParams.get('drawer') === 'invite';
  const openInviteDrawer = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('drawer', 'invite');
      return next;
    });
  };
  const closeInviteDrawer = () => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete('drawer');
      return next;
    });
  };

  // URL-driven tab state with fallback
  const [activeTab, setTab] = useUrlState<ClassTab>('tab', CLASS_TAB_IDS, 'overview');

  // Class detail queries & mutations
  const { query: detail, update, assignProfessor } = useClassDetail(classId);
  const professors = useOrgProfessors(canManageOrg);

  const [withdrawAllOpen, setWithdrawAllOpen] = useState(false);
  const [deleteClassOpen, setDeleteClassOpen] = useState(false);
  const deleteClass = useDeleteClass(classId);

  // Roster tab state & hooks
  const [rosterPage, setRosterPage] = useState(1);
  const [rosterSearch, setRosterSearch] = useState('');
  const [rosterDraft, setRosterDraft] = useState('');
  const [withdrawTarget, setWithdrawTarget] = useState<number | null>(null);

  const roster = useClassRoster(
    classId,
    { search: rosterSearch || undefined, page: rosterPage, pageSize: ROSTER_PAGE_SIZE },
    activeTab === 'students',
  );
  const queryClient = useQueryClient();
  const withdraw = useWithdrawStudent(classId);
  const enrollStudent = useEnrollStudent(classId);
  const [selectedStudentToEnroll, setSelectedStudentToEnroll] = useState('');
  const orgUsersQuery = useOrgUsers(canManageOrg);

  const eligibleOrgStudents = useMemo(() => {
    if (!orgUsersQuery.data) return [];
    const currentMemberIds = new Set((roster.data?.data ?? []).map((s) => s.userId));
    return orgUsersQuery.data.filter(
      (u) => u.role === 'org_student' && !currentMemberIds.has(u.userId),
    );
  }, [orgUsersQuery.data, roster.data]);

  // Invitations tab state & hooks
  const [invitesPage, setInvitesPage] = useState(1);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<InvitationDto | null>(null);

  const invitations = useClassInvitations(
    classId,
    { page: invitesPage, pageSize: INVITES_PAGE_SIZE },
    activeTab === 'invitations',
  );
  const resendInvite = useResendInvitation(classId);
  const revokeInvite = useRevokeInvitation(classId);
  const generateJoinCode = useGenerateJoinCode(classId);
  const [joinCode, setJoinCode] = useState<ClassJoinCodeDto | null>(null);

  // Progress tab state & hooks
  const [progressSort, setProgressSort] = useState<SortKey>({
    column: 'fullName',
    direction: 'asc',
  });
  const [selectedProgressUserId, setSelectedProgressUserId] = useState<number | null>(null);

  const classProgress = useClassStudents(
    classId,
    activeTab === 'progress' || activeTab === 'overview',
  );
  const studentDetail = useStudentDetail(classId, selectedProgressUserId);

  const sortedProgressStudents = useMemo(
    () => sortStudents(classProgress.data?.students ?? [], progressSort),
    [classProgress.data, progressSort],
  );
  const selectedProgressStudent =
    selectedProgressUserId === null
      ? null
      : ((classProgress.data?.students ?? []).find((st) => st.userId === selectedProgressUserId) ??
        null);
  const [progressPage, setProgressPage] = useState(1);
  const progressTotalPages = Math.max(
    1,
    Math.ceil(sortedProgressStudents.length / PROGRESS_PAGE_SIZE),
  );
  const currentProgressPage = Math.min(progressPage, progressTotalPages);
  const pagedProgressStudents = sortedProgressStudents.slice(
    (currentProgressPage - 1) * PROGRESS_PAGE_SIZE,
    currentProgressPage * PROGRESS_PAGE_SIZE,
  );

  if (detail.isLoading) {
    return (
      <NotionPage>
        <NotionTitle icon="classes" title="Class" />
        <LoadingState
          stages={['Loading cohort', 'Fetching roster and assignments', 'Almost ready']}
        />
      </NotionPage>
    );
  }

  if (detail.isError || !detail.data) {
    return (
      <NotionPage>
        <NotionTitle icon="classes" title="Class" />
        <ErrorState
          message={detail.error?.message ?? 'Unable to load this class.'}
          onRetry={() => void detail.refetch()}
        />
      </NotionPage>
    );
  }

  const klass = detail.data;

  const applyRosterSearch = () => {
    setRosterPage(1);
    setRosterSearch(rosterDraft.trim());
  };

  // Optimistic: the roster row flips to "Withdrawn" at once; the hook shows the Undo toast.
  const handleWithdraw = (userId: number) => {
    setWithdrawTarget(null);
    withdraw.mutate(userId);
  };

  const handleResend = (inv: InvitationDto) => {
    setResendingId(inv.invitationId);
    resendInvite.mutate(inv.invitationId, {
      onSuccess: () => {
        toast.success('Invitation resent.');
      },
      onError: (error) => toast.error(error.message),
      onSettled: () => setResendingId(null),
    });
  };

  const handleRevoke = () => {
    if (!revokeTarget) return;
    // Optimistic: the row flips to "Revoked" at once and rolls back (with a toast) if the API refuses.
    const target = revokeTarget;
    setRevokeTarget(null);
    revokeInvite.mutate(target.invitationId, {
      onSuccess: () =>
        toast.success(`Invitation to ${target.inviteeEmail} revoked. Its link no longer works.`),
    });
  };

  const handleGenerateJoinCode = () => {
    generateJoinCode.mutate(undefined, {
      onSuccess: (data) => {
        setJoinCode(data);
      },
      onError: (error) => toast.error(error.message),
    });
  };

  return (
    <NotionPage>
      <NotionTitle
        icon="classes"
        title={klass.className}
        actions={
          <Button variant="ghost" size="sm" iconName="arrow-left" onClick={handleBack}>
            Back
          </Button>
        }
      />

      {/* min-h-9 = the roster toolbar's button height, so the bar never changes height per tab. */}
      <DataToolbar className="min-h-9">
        <TabSwitcher
          items={CLASS_TAB_ITEMS}
          value={activeTab}
          onChange={setTab}
          ariaLabel="Cohort sections"
          idPrefix="class-detail"
        />
        {activeTab === 'students' ? (
          <>
            <SearchInput
              label="Search students"
              size="sm"
              className="min-w-0 flex-1 basis-56"
              value={rosterDraft}
              onValueChange={setRosterDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applyRosterSearch();
              }}
            />
            <Button variant="secondary" size="sm" onClick={applyRosterSearch}>
              Search
            </Button>
            {rosterSearch ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRosterDraft('');
                  setRosterSearch('');
                  setRosterPage(1);
                }}
              >
                Reset
              </Button>
            ) : null}

            {canInvite && (
              <div className="data-toolbar__end">
                {canManageOrg && (
                  <div className="flex items-center gap-1.5">
                    <Select
                      aria-label="Existing student to enroll"
                      size="sm"
                      inline
                      disabled={eligibleOrgStudents.length === 0}
                      placeholder={
                        orgUsersQuery.isLoading
                          ? 'Loading students…'
                          : eligibleOrgStudents.length === 0
                            ? 'Everyone is enrolled'
                            : 'Enroll existing student…'
                      }
                      value={selectedStudentToEnroll}
                      onChange={(e) => setSelectedStudentToEnroll(e.target.value)}
                      options={eligibleOrgStudents.map((s) => ({
                        value: String(s.userId),
                        label: s.fullName ? `${s.fullName} (${s.email})` : s.email,
                      }))}
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!selectedStudentToEnroll}
                      status={mutationStatus(enrollStudent)}
                      statusLabels={{
                        loading: 'Enrolling…',
                        success: 'Enrolled',
                        error: "Couldn't enroll",
                      }}
                      onClick={() => {
                        const student = eligibleOrgStudents.find(
                          (s) => String(s.userId) === selectedStudentToEnroll,
                        );
                        if (!student) return;
                        // Optimistic: the student shows in the roster at once (Undo in the toast).
                        enrollStudent.mutate({
                          userId: student.userId,
                          fullName: student.fullName,
                          email: student.email,
                        });
                        setSelectedStudentToEnroll('');
                      }}
                    >
                      Enroll
                    </Button>
                  </div>
                )}
                <Button variant="primary" size="sm" iconName="plus" onClick={openInviteDrawer}>
                  Invite member
                </Button>
              </div>
            )}
          </>
        ) : null}
      </DataToolbar>

      {/* ─── Overview Tab ─── */}
      <TabPanel idPrefix="class-detail" id="overview" active={activeTab === 'overview'}>
        <div className="grid gap-8">
          <StatBlocks
            items={[
              {
                label: 'Enrolled',
                value: klass.studentCount,
                hint: `${Math.max(0, klass.maxStudents - klass.studentCount)} of ${pluralize(klass.maxStudents, 'seat', 'seats')} open`,
                tone:
                  klass.maxStudents > 0 && klass.studentCount >= klass.maxStudents
                    ? 'warning'
                    : 'neutral',
                onClick: () => setTab('students'),
              },
              {
                label: 'Average progress',
                value: classProgress.data
                  ? `${Math.round(
                      (classProgress.data.students ?? []).reduce(
                        (n, st) => n + st.progressPercentage,
                        0,
                      ) / Math.max(1, (classProgress.data.students ?? []).length),
                    )}%`
                  : '–',
                onClick: () => setTab('progress'),
              },
              {
                label: 'Pending invitations',
                value: invitations.data?.total ?? 0,
                onClick: () => setTab('invitations'),
              },
            ]}
          />
          <PropertyList
            items={[
              {
                label: 'Lead professor',
                icon: 'person',
                value: canManageOrg ? (
                  <ProfessorAssignmentSelector
                    professors={professors.query.data ?? []}
                    currentProfessorUserId={klass.professorUserId}
                    status={mutationStatus(assignProfessor)}
                    onAssign={(professorUserId) =>
                      assignProfessor.mutate(professorUserId, {
                        onSuccess: () => toast.success('Professor assigned.'),
                      })
                    }
                  />
                ) : (
                  (klass.professorName ?? 'No professor assigned yet')
                ),
              },
              {
                label: 'Slug',
                icon: 'link',
                value: <span className="font-mono">{klass.slug}</span>,
              },
              {
                label: 'Created',
                icon: 'calendar',
                value: formatDate(klass.createdAt),
              },
              {
                label: 'Description',
                icon: 'lesson',
                value: klass.description || 'No description provided.',
              },
            ]}
          />
        </div>
      </TabPanel>

      {/* ─── Students Tab ─── */}
      <TabPanel idPrefix="class-detail" id="students" active={activeTab === 'students'}>
        <div className="flex flex-col gap-4">
          {roster.isError ? (
            <ErrorState
              message={roster.error?.message ?? 'Unable to load roster.'}
              onRetry={() => void roster.refetch()}
            />
          ) : (
            <>
              <ClassRosterTable
                students={roster.data?.data ?? []}
                isLoading={roster.isLoading}
                canManage={canInvite}
                onWithdraw={(userId) => setWithdrawTarget(userId)}
                busy={roster.isPlaceholderData}
                filtered={rosterSearch !== ''}
              />
              {roster.data ? (
                <Pagination
                  page={roster.data.page}
                  pageSize={roster.data.pageSize}
                  total={roster.data.total}
                  totalPages={roster.data.totalPages}
                  onPageChange={setRosterPage}
                  isLoading={roster.isPlaceholderData}
                />
              ) : null}
            </>
          )}

          {withdrawTarget !== null && (
            <ConfirmDialog
              open
              title="Withdraw student"
              onCancel={() => setWithdrawTarget(null)}
              onConfirm={() => handleWithdraw(withdrawTarget)}
              confirmLabel="Withdraw"
              message="Remove this student from the class? Their historical enrollment record is preserved."
            />
          )}
        </div>
      </TabPanel>

      {/* ─── Progress Tab ─── */}
      <TabPanel idPrefix="class-detail" id="progress" active={activeTab === 'progress'}>
        <div className="space-y-6">
          {classProgress.isLoading ? (
            <LoadingState
              stages={['Loading cohort progress', 'Totalling lesson completions', 'Almost ready']}
            />
          ) : classProgress.isError ? (
            <ErrorState
              message={classProgress.error?.message ?? 'Unable to load cohort progress.'}
              onRetry={() => void classProgress.refetch()}
            />
          ) : (
            <>
              <ModuleProgressSummaryRow
                modules={classProgress.data?.moduleAverages ?? []}
                isLoading={classProgress.isLoading}
              />

              <div>
                <StudentProgressTable
                  students={pagedProgressStudents}
                  isLoading={classProgress.isLoading}
                  sort={progressSort}
                  onSortChange={(next) => {
                    setProgressSort(next);
                    setProgressPage(1);
                  }}
                  onSelectStudent={setSelectedProgressUserId}
                />
                <Pagination
                  page={currentProgressPage}
                  pageSize={PROGRESS_PAGE_SIZE}
                  total={sortedProgressStudents.length}
                  totalPages={progressTotalPages}
                  onPageChange={setProgressPage}
                />
              </div>
            </>
          )}
        </div>
      </TabPanel>

      {/* ─── Student progress detail (read-only drawer) ─── */}
      <Drawer
        open={selectedProgressUserId !== null}
        onClose={() => setSelectedProgressUserId(null)}
        title={
          selectedProgressStudent?.fullName ?? studentDetail.data?.student.fullName ?? 'Student'
        }
        size="lg"
      >
        {studentDetail.isLoading ? (
          <LoadingState
            stages={['Loading student detail', 'Fetching module progress', 'Almost ready']}
          />
        ) : studentDetail.isError || !studentDetail.data ? (
          <ErrorState
            message={studentDetail.error?.message ?? 'Unable to load student detail.'}
            onRetry={() => void studentDetail.refetch()}
          />
        ) : (
          <div className="flex flex-col gap-6">
            <PropertyList
              items={[
                {
                  label: 'Email',
                  icon: 'email',
                  value: studentDetail.data.student.email,
                },
                {
                  label: 'Status',
                  icon: 'pending',
                  value: selectedProgressStudent
                    ? studentStatus(selectedProgressStudent)
                    : studentDetail.data.course && studentDetail.data.course.totalLessons > 0
                      ? studentStatus(studentDetail.data.course)
                      : 'Not started',
                },
                {
                  label: 'Last active',
                  icon: 'clock',
                  value: lastActiveLabel(
                    selectedProgressStudent?.lastActiveAt ??
                      studentDetail.data.activity[0]?.createdAt ??
                      null,
                  ),
                },
              ]}
            />
            <CourseProgressCard course={studentDetail.data.course} isLoading={false} />
            <section>
              <h2 className="mb-3 text-sm font-semibold text-card-foreground">Module breakdown</h2>
              <ModuleBreakdownTable modules={studentDetail.data.modules} isLoading={false} />
            </section>
            <section>
              <h2 className="mb-3 text-sm font-semibold text-card-foreground">Activity log</h2>
              <ActivityLogTable items={studentDetail.data.activity} isLoading={false} />
            </section>
          </div>
        )}
      </Drawer>

      {/* ─── Assignments Tab (chaos sprint) ─── */}
      <TabPanel idPrefix="class-detail" id="assignments" active={activeTab === 'assignments'}>
        <ClassAssignmentsPanel classId={classId} canManage={canManage} />
      </TabPanel>

      {/* ─── Invitations Tab ─── */}
      <TabPanel idPrefix="class-detail" id="invitations" active={activeTab === 'invitations'}>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-card-foreground">Cohort invitations</h3>
            {canInvite && (
              <Button variant="primary" size="sm" iconName="plus" onClick={openInviteDrawer}>
                Invite member
              </Button>
            )}
          </div>

          {invitations.isError ? (
            <ErrorState
              message={invitations.error?.message ?? 'Unable to load invitations.'}
              onRetry={() => void invitations.refetch()}
            />
          ) : (
            <>
              <InvitationStatusTable
                invitations={invitations.data?.data ?? []}
                isLoading={invitations.isLoading}
                canResend={canInvite}
                resendingId={resendingId}
                onResend={handleResend}
                onRevoke={canInvite ? (inv) => setRevokeTarget(inv) : undefined}
                busy={invitations.isPlaceholderData}
              />
              {revokeTarget ? (
                <ConfirmDialog
                  open
                  tone="danger"
                  title="Revoke invitation"
                  message={`Revoke the invitation sent to ${revokeTarget.inviteeEmail}? The link in their email will stop working. You can invite them again later.`}
                  confirmLabel="Revoke"
                  onCancel={() => setRevokeTarget(null)}
                  onConfirm={handleRevoke}
                />
              ) : null}
              {invitations.data ? (
                <Pagination
                  page={invitations.data.page}
                  pageSize={invitations.data.pageSize}
                  total={invitations.data.total}
                  totalPages={invitations.data.totalPages}
                  onPageChange={setInvitesPage}
                  isLoading={invitations.isPlaceholderData}
                />
              ) : null}
            </>
          )}
        </div>
      </TabPanel>

      {/* ─── Settings Tab ─── */}
      <TabPanel idPrefix="class-detail" id="settings" active={activeTab === 'settings'}>
        <div className="space-y-6">
          {/* General Cohort Settings */}
          <ClassSettingsCard
            key={klass.classId}
            klass={klass}
            canManage={canManage}
            update={update}
          />

          {/* Reusable class code: students self-enroll without email invites. */}
          {canManage && (
            <section className="grid max-w-3xl gap-4">
              <h3 className="m-0 text-base font-semibold text-card-foreground">Class join code</h3>

              {joinCode ? (
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <code className="tnum-zero flex-1 rounded-lg border border-border bg-paper px-4 py-3 text-center font-mono text-lg font-bold tracking-widest text-card-foreground">
                      {joinCode.code}
                    </code>
                    <div className="flex items-center gap-2">
                      <CopyButton
                        variant="text"
                        size="sm"
                        value={joinCode.code}
                        label="Copy code"
                      />
                      <Button
                        size="sm"
                        onClick={handleGenerateJoinCode}
                        status={mutationStatus(generateJoinCode)}
                        statusLabels={{
                          loading: 'Generating…',
                          success: 'New code',
                          error: "Couldn't generate",
                        }}
                      >
                        Regenerate
                      </Button>
                    </div>
                  </div>
                  <p className="tnum text-xs text-muted">
                    Expires {formatDateTime(joinCode.expiresAt)}.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-sm text-card-foreground">No active join code.</p>
                  <Button
                    size="sm"
                    onClick={handleGenerateJoinCode}
                    status={mutationStatus(generateJoinCode)}
                    statusLabels={{
                      loading: 'Generating…',
                      success: 'Generated',
                      error: "Couldn't generate",
                    }}
                  >
                    Generate join code
                  </Button>
                </div>
              )}
            </section>
          )}

          {/* Danger zone: only for people the API lets manage this class (class:manage / org:classes:manage). */}
          {canManage ? (
            <Callout icon="warning" tone="danger" title="Danger zone">
              <div className="mt-3 grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 basis-60">
                    Withdraw every student from this class.
                  </span>
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={klass.studentCount === 0}
                    onClick={() => setWithdrawAllOpen(true)}
                  >
                    Withdraw all students
                  </Button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="min-w-0 flex-1 basis-60">Delete the class and its roster.</span>
                  <Button variant="danger" size="sm" onClick={() => setDeleteClassOpen(true)}>
                    Delete class
                  </Button>
                </div>
              </div>
            </Callout>
          ) : null}
        </div>
      </TabPanel>

      {/* ─── SLIDE-OVER INVITATION DRAWER ─── */}
      <OrgInviteDrawer
        isOpen={isInviteDrawerOpen}
        onClose={closeInviteDrawer}
        defaultRole="student"
        defaultClassId={Number(classId)}
        onSuccess={() => {
          void invitations.refetch();
          void detail.refetch();
          void roster.refetch();
        }}
      />

      {withdrawAllOpen && (
        <ConfirmDialog
          open
          tone="danger"
          title="Withdraw all students"
          onCancel={() => setWithdrawAllOpen(false)}
          onConfirm={async () => {
            try {
              // The roster tab only holds one page (and may not be loaded): fetch every page first.
              const everyone: Array<{ userId: number; isActive: boolean }> = [];
              let rosterPageNumber = 1;
              let rosterPagesTotal = 1;
              do {
                const result = await classService.getRoster(classId, {
                  page: rosterPageNumber,
                  pageSize: 100,
                });
                everyone.push(...result.data);
                rosterPagesTotal = result.totalPages;
                rosterPageNumber += 1;
              } while (rosterPageNumber <= rosterPagesTotal);
              for (const s of everyone.filter((student) => student.isActive)) {
                await classService.withdrawStudent(classId, s.userId);
              }
              toast.success('All students withdrawn from cohort.');
              for (const key of [
                QUERY_KEYS.org.classDetail(classId),
                QUERY_KEYS.org.classes,
                QUERY_KEYS.org.users,
                QUERY_KEYS.org.me,
                QUERY_KEYS.org.analytics,
              ]) {
                void queryClient.invalidateQueries({ queryKey: key });
              }
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'Failed to withdraw students';
              toast.error(msg);
            } finally {
              setWithdrawAllOpen(false);
            }
          }}
          confirmLabel="Withdraw all"
          statusLabels={{
            loading: 'Withdrawing…',
            success: 'Withdrawn',
            error: "Couldn't withdraw",
          }}
          message={`Are you sure you want to withdraw all ${pluralize(klass.studentCount, 'student', 'students')} from this cohort? Their historical progress is kept safe.`}
          consequence={`Withdraws all ${pluralize(klass.studentCount, 'student', 'students')} from the roster in one pass. Their progress history is preserved, and they can be enrolled again later.`}
          confirmText={klass.className}
          confirmTextLabel={`Type "${klass.className}" to confirm withdrawing everyone`}
        />
      )}

      {deleteClassOpen && (
        <ConfirmDialog
          open
          tone="danger"
          title="Delete class"
          onCancel={() => setDeleteClassOpen(false)}
          onConfirm={() =>
            deleteClass.mutate(undefined, {
              onSuccess: (result) => {
                setDeleteClassOpen(false);
                toast.success(`${result.className} was deleted.`);
                navigate(ROUTES.ORG_CLASSES);
              },
              onError: (error) => toast.error(error.message),
            })
          }
          confirmLabel="Delete class"
          statusLabels={{ loading: 'Deleting…', success: 'Deleted', error: "Couldn't delete" }}
          isLoading={deleteClass.isPending}
          message={`Permanently delete "${klass.className}" and its ${klass.studentCount} enrollment(s)? Active join codes and invitations will be revoked. This cannot be undone.`}
          consequence={`Deletes "${klass.className}", its roster of ${klass.studentCount} enrollment(s), its invitations and its active join codes. This can't be undone.`}
          confirmText={klass.className}
          confirmTextLabel={`Type "${klass.className}" to confirm deletion`}
        />
      )}
    </NotionPage>
  );
}

export default OrgClassDetailPage;
