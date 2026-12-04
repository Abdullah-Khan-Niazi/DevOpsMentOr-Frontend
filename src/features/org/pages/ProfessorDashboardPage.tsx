import { useMemo } from 'react';
import { generatePath, useNavigate } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import {
  BlockList,
  BlockSkeleton,
  Button,
  Callout,
  DatabaseView,
  EmptyState,
  ErrorState,
  NotionPage,
  NotionTitle,
  StatBlocks,
  ToggleBlock,
  type DatabaseColumn,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { formatNumber, formatRelativeTime } from '@/shared/utils';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { progressService } from '@/features/progress/services';
import type { StudentProgressDto } from '@/features/progress/types';
import { assignmentService } from '../services/assignmentService';
import { useOrgClasses } from '../hooks';
import type { ClassAssignmentWithStatsDto, ClassDto } from '../types';

const AT_RISK_PERCENT = 25;
const INACTIVE_DAYS = 7;
const DAY_MS = 86_400_000;

interface AtRiskRow extends StudentProgressDto {
  classId: number;
  className: string;
}

interface DeadlineRow extends ClassAssignmentWithStatsDto {
  className: string;
}

function isAtRisk(student: StudentProgressDto): boolean {
  if (student.progressPercentage < AT_RISK_PERCENT) return true;
  if (!student.lastActiveAt) return true;
  return Date.now() - new Date(student.lastActiveAt).getTime() > INACTIVE_DAYS * DAY_MS;
}

const classColumns = (go: (c: ClassDto) => void): DatabaseColumn<ClassDto>[] => [
  { id: 'name', header: 'Class', render: (c) => c.className, sortValue: (c) => c.className },
  {
    id: 'students',
    header: 'Students',
    alignEnd: true,
    render: (c) => `${formatNumber(c.studentCount)} / ${formatNumber(c.maxStudents)}`,
    sortValue: (c) => c.studentCount,
  },
  {
    id: 'open',
    header: '',
    alignEnd: true,
    render: (c) => (
      <Button variant="secondary" size="sm" onClick={() => go(c)}>
        Progress
      </Button>
    ),
  },
];

/** Professor home: my classes, work needing attention, at-risk students and deadlines. */
export function ProfessorDashboardPage() {
  const navigate = useNavigate();
  const userId = useAuthStore((s) => s.user?.userId);
  const classesQuery = useOrgClasses({ pageSize: 100 });

  const myClasses = useMemo(() => {
    const all = classesQuery.data?.data ?? [];
    const mine = all.filter((c) => c.professorUserId === Number(userId));
    return mine.length > 0 ? mine : all;
  }, [classesQuery.data, userId]);

  const studentQueries = useQueries({
    queries: myClasses.map((c) => ({
      queryKey: ['professor-dashboard', 'students', c.classId],
      queryFn: () => progressService.getClassStudents(c.classId, 1, 100),
      retry: false,
    })),
  });
  const assignmentQueries = useQueries({
    queries: myClasses.map((c) => ({
      queryKey: ['professor-dashboard', 'assignments', c.classId],
      queryFn: () => assignmentService.listForClass(c.classId),
      retry: false,
    })),
  });

  const detailsLoading = [...studentQueries, ...assignmentQueries].some((q) => q.isLoading);

  // Small per-class lists: derived on render (useQueries results are new arrays each render).
  const atRisk: AtRiskRow[] = myClasses.flatMap((c, i) =>
    (studentQueries[i]?.data?.students ?? [])
      .filter(isAtRisk)
      .map((s) => ({ ...s, classId: c.classId, className: c.className })),
  );

  const deadlines: DeadlineRow[] = myClasses
    .flatMap((c, i) =>
      (assignmentQueries[i]?.data ?? []).map((a) => ({ ...a, className: c.className })),
    )
    .filter((a) => a.dueDate && a.state !== 'completed')
    .sort((a, b) => new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime());

  const toReview = deadlines.filter((a) => a.state === 'overdue' || a.overdueCount > 0);
  const studentTotal = myClasses.reduce((sum, c) => sum + c.studentCount, 0);

  const openProgress = (c: { classId: number }) =>
    navigate(generatePath(ROUTES.PROFESSOR_CLASS_PROGRESS, { classId: String(c.classId) }));

  const atRiskColumns: DatabaseColumn<AtRiskRow>[] = [
    {
      id: 'student',
      header: 'Student',
      render: (s) => s.fullName ?? s.email,
      sortValue: (s) => s.fullName ?? s.email,
    },
    { id: 'class', header: 'Class', render: (s) => s.className, sortValue: (s) => s.className },
    {
      id: 'progress',
      header: 'Progress',
      alignEnd: true,
      render: (s) => `${Math.round(s.progressPercentage)}%`,
      sortValue: (s) => s.progressPercentage,
    },
    {
      id: 'active',
      header: 'Last active',
      alignEnd: true,
      render: (s) => (s.lastActiveAt ? formatRelativeTime(s.lastActiveAt) : 'Never'),
      sortValue: (s) => (s.lastActiveAt ? new Date(s.lastActiveAt).getTime() : 0),
    },
  ];

  return (
    <NotionPage>
      <NotionTitle
        icon="classes"
        title="Teaching"
        description="Your classes, what needs review, and who needs a nudge."
      />

      <StatBlocks
        loading={classesQuery.isLoading}
        items={[
          { label: 'Classes', value: formatNumber(myClasses.length) },
          { label: 'Students', value: formatNumber(studentTotal) },
          { label: 'Need attention', value: detailsLoading ? '-' : formatNumber(atRisk.length) },
          {
            label: 'Overdue assignments',
            value: detailsLoading ? '-' : formatNumber(toReview.length),
          },
        ]}
      />

      {!detailsLoading && atRisk.length > 0 ? (
        <Callout
          icon="warning"
          tone="warning"
          title={`${atRisk.length} students are falling behind`}
        >
          Under {AT_RISK_PERCENT}% progress or inactive for {INACTIVE_DAYS} days.
        </Callout>
      ) : null}

      <DatabaseView
        title="My classes"
        icon="classes"
        rows={myClasses}
        rowKey={(c) => c.classId}
        columns={classColumns(openProgress)}
        onRowClick={openProgress}
        loading={classesQuery.isLoading}
        error={classesQuery.isError ? 'Unable to load your classes.' : null}
        onRetry={() => void classesQuery.refetch()}
        emptyTitle="No classes assigned yet"
        emptyMessage="Classes you teach will show up here."
        addLabel="New class"
        onAdd={() => navigate(ROUTES.ORG_CLASS_NEW)}
      />

      <ToggleBlock
        title="Assignments to review"
        icon="task"
        count={toReview.length}
        busy={detailsLoading}
      >
        {detailsLoading ? (
          <BlockSkeleton rows={2} />
        ) : toReview.length === 0 ? (
          <EmptyState title="Nothing overdue" message="Every assignment is on track." />
        ) : (
          <BlockList
            items={toReview.map((a) => ({
              id: a.assignmentId,
              icon: 'clock',
              title: `${a.courseTitle} in ${a.className}`,
              meta: `${a.overdueCount} overdue`,
              href: generatePath(ROUTES.PROFESSOR_CLASS_PROGRESS, { classId: String(a.classId) }),
            }))}
          />
        )}
      </ToggleBlock>

      <ToggleBlock
        title="Upcoming deadlines"
        icon="calendar"
        count={deadlines.length}
        busy={detailsLoading}
      >
        {detailsLoading ? (
          <BlockSkeleton rows={2} />
        ) : deadlines.length === 0 ? (
          <EmptyState title="No deadlines set" />
        ) : (
          <BlockList
            items={deadlines.slice(0, 8).map((a) => ({
              id: a.assignmentId,
              icon: 'calendar',
              title: `${a.courseTitle} in ${a.className}`,
              meta: new Date(a.dueDate!).toLocaleDateString(),
            }))}
          />
        )}
      </ToggleBlock>

      <ToggleBlock
        title="At-risk students"
        icon="warning"
        count={atRisk.length}
        busy={detailsLoading}
      >
        {studentQueries.some((q) => q.isError) ? (
          <ErrorState compact message="Some classes could not be loaded." />
        ) : (
          <DatabaseView
            title="Students"
            rows={atRisk}
            rowKey={(s) => `${s.classId}-${s.userId}`}
            columns={atRiskColumns}
            onRowClick={openProgress}
            loading={detailsLoading}
            emptyTitle="Everyone is on track"
          />
        )}
      </ToggleBlock>
    </NotionPage>
  );
}

export default ProfessorDashboardPage;
