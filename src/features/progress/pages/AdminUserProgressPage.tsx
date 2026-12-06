import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  DataTable,
  ErrorState,
  NotionPage,
  NotionPageSkeleton,
  NotionTitle,
  Pagination,
  PropertyList,
  Select,
  StatBlocks,
  ToggleBlock,
  type DataTableColumn,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { ActivityLogTable } from '../components/ActivityLogTable';
import { ModuleBreakdownTable } from '../components/ModuleBreakdownTable';
import { useAdminUserProgress } from '../hooks';
import type { QuizAttemptDto } from '../types';

const PAGE_SIZE = 20;

/** Positive integer from `?courseId=`, or null when absent or invalid. */
function readCourseId(raw: string | null): number | null {
  const value = Number(raw);
  return raw !== null && Number.isInteger(value) && value > 0 ? value : null;
}

function formatDateTime(value: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDuration(seconds: number | null): string {
  if (seconds === null) return '-';
  const minutes = Math.floor(seconds / 60);
  return minutes > 0 ? `${minutes} min ${seconds % 60} s` : `${seconds} s`;
}

const QUIZ_COLUMNS: DataTableColumn<QuizAttemptDto>[] = [
  {
    id: 'attempt',
    header: 'Attempt',
    sortValue: (a) => a.attemptNumber,
    render: (a) => `#${a.attemptNumber}`,
  },
  {
    id: 'score',
    header: 'Score',
    align: 'end',
    sortValue: (a) => a.score,
    render: (a) => <span className="tabular-nums">{a.score}%</span>,
  },
  {
    id: 'result',
    header: 'Result',
    sortValue: (a) => (a.isPassed ? 1 : 0),
    render: (a) =>
      a.isPassed ? (
        <span className="text-success">Passed</span>
      ) : (
        <span className="text-signal">Failed</span>
      ),
  },
  {
    id: 'time',
    header: 'Time taken',
    hideBelow: 'md',
    align: 'end',
    muted: true,
    render: (a) => formatDuration(a.timeTakenSeconds),
  },
  {
    id: 'startedAt',
    header: 'Started',
    hideBelow: 'sm',
    align: 'end',
    nowrap: true,
    muted: true,
    sortValue: (a) => new Date(a.startedAt).getTime(),
    render: (a) => formatDateTime(a.startedAt),
  },
];

/** SCR-F5-05: platform-admin full progress view for one user (F5-API-12). */
export function AdminUserProgressPage() {
  const { userId = '' } = useParams<{ userId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const courseId = readCourseId(searchParams.get('courseId'));
  const [page, setPage] = useState(1);

  const query = useAdminUserProgress(userId, courseId);
  const data = query.data;

  const activity = useMemo(() => data?.activity ?? [], [data]);
  const pagedActivity = activity.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const totalPages = Math.max(1, Math.ceil(activity.length / PAGE_SIZE));

  const courseOptions = data?.courseOptions ?? [];
  const selectedCourseId = courseId ?? data?.course?.courseId ?? courseOptions[0]?.courseId ?? null;

  function selectCourse(next: number) {
    setPage(1);
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current);
        params.set('courseId', String(next));
        return params;
      },
      { replace: true },
    );
  }

  if (query.isLoading) {
    return <NotionPageSkeleton label="Loading user progress" stats={4} sections={3} />;
  }

  if (query.isError || !data) {
    return (
      <NotionPage>
        <NotionTitle icon="chart" title="User progress" />
        <ErrorState
          message={query.error?.message ?? 'Unable to load user progress.'}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      </NotionPage>
    );
  }

  const { user, course, modules, quizAttempts } = data;
  const name = user.fullName ?? user.username;
  const completedModules = modules.filter((module) => module.isCompleted).length;
  const passed = quizAttempts.filter((attempt) => attempt.isPassed).length;
  const bestScore = quizAttempts.reduce((best, attempt) => Math.max(best, attempt.score), 0);

  return (
    <NotionPage>
      <NotionTitle
        icon="chart"
        title={`${name}: progress`}
        actions={
          courseOptions.length > 1 ? (
            <Select
              aria-label="Course"
              size="sm"
              inline
              value={selectedCourseId ?? ''}
              onChange={(event) => selectCourse(Number(event.target.value))}
              options={courseOptions.map((option) => ({
                value: String(option.courseId),
                label: option.title,
              }))}
            />
          ) : null
        }
      />

      <StatBlocks
        items={[
          {
            label: 'Course progress',
            value: course ? `${Math.round(course.progressPercentage)}%` : '-',
            hint: course?.isCompleted ? 'Completed' : undefined,
          },
          {
            label: 'Lessons completed',
            value: course ? `${course.completedLessonCount} / ${course.totalLessons}` : '-',
          },
          {
            label: 'Modules completed',
            value: modules.length ? `${completedModules} / ${modules.length}` : '-',
          },
          {
            label: 'Quiz attempts',
            value: quizAttempts.length,
            hint: quizAttempts.length ? `${passed} passed · best ${bestScore}%` : undefined,
          },
        ]}
      />

      <PropertyList
        items={[
          {
            label: 'Learner',
            icon: 'person',
            value: (
              <Link
                to={ROUTES.ADMIN_USER_DETAIL.replace(':userId', String(user.userId))}
                className="text-brand-600 hover:underline"
              >
                {name}
              </Link>
            ),
          },
          {
            label: 'Email',
            icon: 'email',
            value: <span className="[overflow-wrap:anywhere]">{user.email}</span>,
          },
          {
            label: 'Course',
            icon: 'course',
            value: course?.courseTitle ?? <span className="text-muted">No course started</span>,
          },
        ]}
      />

      <ToggleBlock title="Module breakdown" icon="module" count={modules.length}>
        <ModuleBreakdownTable modules={modules} isLoading={false} />
      </ToggleBlock>

      <ToggleBlock title="Quiz attempts" icon="quiz" count={quizAttempts.length}>
        {quizAttempts.length === 0 ? (
          <p className="m-0 text-sm text-muted">No quiz attempts yet.</p>
        ) : (
          <DataTable
            label="Quiz attempts"
            rows={quizAttempts}
            rowKey={(attempt) => attempt.attemptId}
            columns={QUIZ_COLUMNS}
          />
        )}
      </ToggleBlock>

      <ToggleBlock title="Activity log" icon="history" count={activity.length}>
        <div className="grid gap-3">
          <ActivityLogTable items={pagedActivity} isLoading={false} />
          {activity.length > PAGE_SIZE ? (
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={activity.length}
              totalPages={totalPages}
              onPageChange={setPage}
            />
          ) : null}
        </div>
      </ToggleBlock>
    </NotionPage>
  );
}

export default AdminUserProgressPage;
