import { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  Button,
  Callout,
  DatabaseView,
  ErrorState,
  Icon,
  NotionPage,
  NotionTitle,
  PageHeader,
  PropertyList,
  Select,
  Skeleton,
  StatBlocks,
  TablePageSkeleton,
  ToggleBlock,
  type DatabaseColumn,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { formatRelativeTime } from '@/shared/utils';
import type { StudentProgressDto } from '../types';
import { useClassStudents, useStudentDetail } from '../hooks';
import { ActivityLogTable } from '../components/ActivityLogTable';
import { ModuleBreakdownTable } from '../components/ModuleBreakdownTable';
import { CourseProgressCard } from '../components/CourseProgressCard';
import { ModuleProgressSummaryRow } from '../components/ModuleProgressSummaryRow';

/** Positive integer from `?courseId=`, or null when absent or invalid. */
function readCourseId(raw: string | null): number | null {
  const value = Number(raw);
  return raw !== null && Number.isInteger(value) && value > 0 ? value : null;
}

function stateOf(student: StudentProgressDto): 'done' | 'progress' | 'new' {
  if (student.progressPercentage >= 100) return 'done';
  return student.progressPercentage > 0 ? 'progress' : 'new';
}

const STUDENT_COLUMNS: DatabaseColumn<StudentProgressDto>[] = [
  {
    id: 'name',
    header: 'Student',
    sortValue: (s) => s.fullName ?? 'Unnamed student',
    render: (s) => s.fullName ?? 'Unnamed student',
  },
  {
    id: 'progress',
    header: 'Progress',
    alignEnd: true,
    sortValue: (s) => s.progressPercentage,
    render: (s) => `${Math.round(s.progressPercentage)}%`,
  },
  {
    id: 'lessons',
    header: 'Lessons',
    alignEnd: true,
    sortValue: (s) => s.completedLessonCount,
    render: (s) => `${s.completedLessonCount} / ${s.totalLessons}`,
  },
  {
    id: 'labs',
    header: 'Labs',
    alignEnd: true,
    sortValue: (s) => s.labsCompleted,
    render: (s) => s.labsCompleted,
  },
  {
    id: 'active',
    header: 'Last active',
    alignEnd: true,
    sortValue: (s) => (s.lastActiveAt ? new Date(s.lastActiveAt).getTime() : 0),
    render: (s) => (s.lastActiveAt ? formatRelativeTime(s.lastActiveAt) : 'Never'),
  },
];

/** SCR-F5-03: professor class analytics with student drill-down. */
export function ProfessorClassProgressPage() {
  const { classId = '' } = useParams<{ classId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const courseId = readCourseId(searchParams.get('courseId'));
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const classQuery = useClassStudents(classId, true, courseId);
  const detail = useStudentDetail(classId, selectedUserId, courseId);

  const students = useMemo(() => classQuery.data?.students ?? [], [classQuery.data]);

  const courseOptions = classQuery.data?.courseOptions ?? [];
  const selectedCourseId = courseId ?? courseOptions[0]?.courseId ?? null;

  function selectCourse(next: number) {
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        params.set('courseId', String(next));
        return params;
      },
      { replace: true },
    );
  }

  const courseSelect =
    courseOptions.length > 1 ? (
      <Select
        label="Course"
        value={selectedCourseId ?? ''}
        onChange={(event) => selectCourse(Number(event.target.value))}
        options={courseOptions.map((option) => ({
          value: String(option.courseId),
          label: option.title,
        }))}
      />
    ) : null;

  if (classQuery.isLoading) {
    return <TablePageSkeleton />;
  }

  if (classQuery.isError) {
    return (
      <NotionPage>
        <NotionTitle icon="classes" title="Class progress" />
        <ErrorState
          message={classQuery.error?.message ?? 'Unable to load class progress.'}
          onRetry={() => void classQuery.refetch()}
        />
      </NotionPage>
    );
  }

  const className = classQuery.data?.className ?? 'Class progress';
  const moduleAverages = classQuery.data?.moduleAverages ?? [];
  const done = students.filter((s) => stateOf(s) === 'done').length;
  const notStarted = students.filter((s) => stateOf(s) === 'new').length;
  const average =
    students.length > 0
      ? Math.round(students.reduce((n, s) => n + s.progressPercentage, 0) / students.length)
      : 0;

  return (
    <NotionPage>
      <NotionTitle
        icon="classes"
        title={className}
        description="How each student is moving through the course."
        actions={
          <Button variant="ghost" size="sm" href={ROUTES.ORG_CLASSES}>
            All classes
          </Button>
        }
      />

      {courseSelect ? (
        <PropertyList items={[{ label: 'Course', icon: 'course', value: courseSelect }]} />
      ) : null}

      <StatBlocks
        items={[
          { label: 'Students', value: students.length },
          { label: 'Average progress', value: `${average}%` },
          { label: 'Completed', value: done },
          { label: 'Not started', value: notStarted },
        ]}
      />

      {notStarted > 0 ? (
        <Callout icon="warning" tone="warning" title={`${notStarted} students have not started`}>
          Open the board view to see who is waiting.
        </Callout>
      ) : null}

      {moduleAverages.length > 0 ? (
        <ToggleBlock title="Module averages" icon="module" count={moduleAverages.length}>
          <ModuleProgressSummaryRow modules={moduleAverages} isLoading={false} />
        </ToggleBlock>
      ) : null}

      <DatabaseView
        title="Students"
        icon="users"
        rows={students}
        rowKey={(s) => s.userId}
        columns={STUDENT_COLUMNS}
        onRowClick={(s) => setSelectedUserId(s.userId)}
        board={{
          columns: [
            { id: 'new', label: 'Not started' },
            { id: 'progress', label: 'In progress' },
            { id: 'done', label: 'Completed' },
          ],
          groupOf: stateOf,
          renderCard: (s) => (
            <span className="grid gap-1">
              <span className="font-semibold">{s.fullName ?? 'Unnamed student'}</span>
              <span className="text-muted">{Math.round(s.progressPercentage)}% complete</span>
            </span>
          ),
        }}
        emptyTitle="No students enrolled yet"
      />

      {selectedUserId !== null ? (
        <div id="student-detail" className="grid gap-6">
          {detail.isLoading ? (
            <div
              className="space-y-6"
              role="status"
              aria-label="Loading student detail"
              aria-busy="true"
            >
              <Skeleton className="h-10 w-64 rounded-md" />
              <Skeleton className="h-40 w-full rounded-md" />
              <Skeleton className="h-72 w-full rounded-md" />
            </div>
          ) : detail.isError || !detail.data ? (
            <ErrorState
              message={detail.error?.message ?? 'Unable to load student detail.'}
              onRetry={() => void detail.refetch()}
            />
          ) : (
            <>
              <PageHeader
                title={detail.data.student.fullName ?? 'Student'}
                actions={
                  <Button variant="ghost" size="sm" onClick={() => setSelectedUserId(null)}>
                    Close detail
                  </Button>
                }
              />
              {detail.data.student.email ? (
                <p className="inline-flex items-center gap-2 text-sm text-muted">
                  <Icon name="email" size={16} />
                  {detail.data.student.email}
                </p>
              ) : null}
              <CourseProgressCard course={detail.data.course} isLoading={false} />
              <ToggleBlock title="Module breakdown" icon="module">
                <ModuleBreakdownTable modules={detail.data.modules} isLoading={false} />
              </ToggleBlock>
              <ToggleBlock title="Activity log" icon="history" defaultOpen={false}>
                <ActivityLogTable items={detail.data.activity} isLoading={false} />
              </ToggleBlock>
            </>
          )}
        </div>
      ) : null}
    </NotionPage>
  );
}

export default ProfessorClassProgressPage;
