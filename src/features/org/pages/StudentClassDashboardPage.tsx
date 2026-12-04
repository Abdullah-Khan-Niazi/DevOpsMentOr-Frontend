import { useSearchParams } from 'react-router-dom';
import {
  BlockList,
  BlockSkeleton,
  EmptyState,
  ErrorState,
  NotionPage,
  NotionTitle,
  PropertyList,
  StatBlocks,
  TabSwitcher,
  ToggleBlock,
  type TabSwitcherItem,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { formatNumber } from '@/shared/utils';
import { useMyClass, useMyClasses } from '@/features/enrollment/hooks';
import { useClassLeaderboard } from '@/features/leaderboard/hooks/useLeaderboard';
import { usePublishedAnnouncements } from '@/features/notifications/hooks/useNotifications';
import { useCoursesProgress } from '@/features/progress/hooks';
import { useMyClassAssignments } from '../hooks/useAssignments';

/** Student home inside a class: progress, assignments, classmates and announcements. */
export function StudentClassDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const classesQuery = useMyClasses();
  const classes = classesQuery.data ?? [];
  const requested = Number(searchParams.get('classId'));
  const selected = classes.find((c) => c.classId === requested) ?? classes[0] ?? null;
  const classId = selected?.classId ?? null;

  const detailQuery = useMyClass(classId !== null, classId ?? undefined);
  const detail = detailQuery.data ?? selected;
  const progressQuery = useCoursesProgress(classId !== null);
  const assignmentsQuery = useMyClassAssignments(classId);
  const boardQuery = useClassLeaderboard(classId);
  const announcementsQuery = usePublishedAnnouncements();

  if (classesQuery.isLoading) {
    return (
      <NotionPage>
        <NotionTitle icon="my-class" title="My class" />
        <BlockSkeleton rows={4} />
      </NotionPage>
    );
  }
  if (classesQuery.isError) {
    return (
      <NotionPage>
        <NotionTitle icon="my-class" title="My class" />
        <ErrorState
          message={classesQuery.error?.message ?? 'Unable to load your classes.'}
          onRetry={() => void classesQuery.refetch()}
          retrying={classesQuery.isRefetching}
        />
      </NotionPage>
    );
  }
  if (!detail || classId === null) {
    return (
      <NotionPage>
        <NotionTitle icon="my-class" title="My class" />
        <EmptyState icon="classes" title="You are not enrolled in a class yet" />
      </NotionPage>
    );
  }

  const tabs: ReadonlyArray<TabSwitcherItem<string>> = classes.map((c) => ({
    id: String(c.classId),
    label: c.className,
    icon: 'classes',
  }));

  const courses = progressQuery.data ?? [];
  const lessonsDone = courses.reduce((n, c) => n + c.completedLessonCount, 0);
  const lessonsTotal = courses.reduce((n, c) => n + c.totalLessons, 0);
  const percent = lessonsTotal > 0 ? Math.round((lessonsDone / lessonsTotal) * 100) : 0;
  const assignments = assignmentsQuery.data ?? [];
  const announcements = (announcementsQuery.data ?? []).slice(0, 5);
  const entries = boardQuery.data?.items ?? [];

  return (
    <NotionPage
      rail={
        <PropertyList
          items={[
            { label: 'Organization', icon: 'organization', value: detail.organizationName },
            {
              label: 'Enrolled',
              icon: 'calendar',
              value: new Date(detail.enrolledAt).toLocaleDateString(),
            },
            {
              label: 'Your rank',
              icon: 'leaderboard',
              value: boardQuery.data?.viewerRank ? `#${boardQuery.data.viewerRank}` : 'Unranked',
            },
          ]}
        />
      }
    >
      <NotionTitle icon="my-class" title={detail.className} description={detail.organizationName} />

      {classes.length > 1 ? (
        <TabSwitcher
          items={tabs}
          value={String(classId)}
          ariaLabel="Class"
          onChange={(id) =>
            setSearchParams(
              (prev) => {
                const next = new URLSearchParams(prev);
                next.set('classId', id);
                return next;
              },
              { replace: true },
            )
          }
        />
      ) : null}

      <StatBlocks
        loading={progressQuery.isLoading}
        items={[
          { label: 'Progress', value: `${percent}%` },
          { label: 'Lessons done', value: formatNumber(lessonsDone) },
          { label: 'Courses', value: formatNumber(courses.length) },
          { label: 'Points', value: formatNumber(boardQuery.data?.viewerPoints ?? 0) },
        ]}
      />

      <ToggleBlock
        title="Assignments"
        icon="task"
        count={assignments.length}
        busy={assignmentsQuery.isLoading}
      >
        {assignmentsQuery.isLoading ? (
          <BlockSkeleton rows={2} />
        ) : assignmentsQuery.isError ? (
          <EmptyState
            title="No assignments to show"
            message="Your professor has not shared any yet."
          />
        ) : assignments.length === 0 ? (
          <EmptyState title="No assignments yet" />
        ) : (
          <BlockList
            items={assignments.map((a) => ({
              id: a.assignmentId,
              icon: 'course',
              title: a.courseTitle,
              meta: `${Math.round(a.progressPercent)}%${a.dueDate ? `, due ${new Date(a.dueDate).toLocaleDateString()}` : ''}`,
              href: ROUTES.LEARN,
            }))}
          />
        )}
      </ToggleBlock>

      <ToggleBlock
        title="Classmates"
        icon="leaderboard"
        count={entries.length}
        busy={boardQuery.isLoading}
      >
        {boardQuery.isLoading ? (
          <BlockSkeleton rows={3} />
        ) : boardQuery.isError ? (
          <ErrorState
            compact
            message="Unable to load the leaderboard."
            onRetry={() => void boardQuery.refetch()}
          />
        ) : entries.length === 0 ? (
          <EmptyState title="No rankings yet" />
        ) : (
          <BlockList
            items={entries.slice(0, 10).map((e, i) => ({
              id: e.userId,
              title: `${i + 1}. ${e.displayName ?? e.fullName ?? e.username ?? 'Student'}`,
              meta: `${formatNumber(e.totalPoints)} pts`,
            }))}
          />
        )}
      </ToggleBlock>

      <ToggleBlock
        title="Announcements"
        icon="megaphone"
        count={announcements.length}
        busy={announcementsQuery.isLoading}
      >
        {announcementsQuery.isLoading ? (
          <BlockSkeleton rows={2} />
        ) : announcements.length === 0 ? (
          <EmptyState title="No announcements" />
        ) : (
          <BlockList
            items={announcements.map((a) => ({
              id: a.announcementId,
              icon: 'megaphone',
              title: a.title,
              meta: a.publishedAt ? new Date(a.publishedAt).toLocaleDateString() : undefined,
            }))}
          />
        )}
      </ToggleBlock>
    </NotionPage>
  );
}

export default StudentClassDashboardPage;
