import { useMemo, useState } from 'react';
import { Link, generatePath, useSearchParams } from 'react-router-dom';
import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  SearchInput,
  TabSwitcher,
  type TabSwitcherItem,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useCountUp, useUrlSearch, useUrlState } from '@/shared/hooks';
import { formatDuration, pluralize } from '@/shared/utils';
import { useLabCatalog } from '@/features/labs/hooks/useLabs';
import type { LabDto } from '@/features/labs/types';
import {
  useContinueLearningPointer,
  useCoursesProgress,
} from '@/features/progress/hooks/useProgress';
import type { ContinueLearningPointerDto, CourseProgressDto } from '@/features/progress/types';
import { CourseCard } from '../components/learn/CourseCard';
import { useLearnCourses } from '../hooks/useCurriculum';
import type { LearnerCourseDto } from '../types';
import { getCourseDomainMeta } from '../utils/courseDomain';
import { LearnPageSkeleton } from './LearnPageSkeleton';
import '../styles/curriculum.css';

const TAB_IDS = ['all', 'in-progress', 'completed', 'labs'] as const;
type LearnTab = (typeof TAB_IDS)[number];

const FILTER_TABS: ReadonlyArray<TabSwitcherItem<LearnTab>> = [
  { id: 'all', label: 'All courses', icon: 'course' },
  { id: 'in-progress', label: 'In progress', icon: 'play' },
  { id: 'completed', label: 'Completed', icon: 'check-circle' },
  { id: 'labs', label: 'Labs', icon: 'lab' },
];

/** Case-insensitive match of the lowercased search text against any field. */
function matchesQuery(query: string, ...fields: Array<string | null | undefined>): boolean {
  if (!query) return true;
  return fields.some((field) => (field ?? '').toLowerCase().includes(query));
}

/** Route for the continue pointer by item kind; a lab keeps its module context in `itemId`. */
function continueTarget(pointer: ContinueLearningPointerDto): string | null {
  if (pointer.kind === 'lab') {
    return pointer.labId === null
      ? null
      : `${generatePath(ROUTES.LEARN_LAB, { labId: String(pointer.labId) })}?itemId=${pointer.lessonId}`;
  }
  if (pointer.kind === 'quiz') {
    return pointer.quizId === null
      ? null
      : generatePath(ROUTES.LEARN_QUIZ, { quizId: String(pointer.quizId) });
  }
  return generatePath(ROUTES.LEARN_LESSON, { lessonId: String(pointer.lessonId) });
}

function LearnHero({
  pointer,
  starterCourse,
  totalCourses,
}: {
  pointer: ContinueLearningPointerDto | null;
  starterCourse: LearnerCourseDto | null;
  totalCourses: number;
}) {
  const target = pointer ? continueTarget(pointer) : null;

  return (
    <section aria-label="Learn overview" className="learn-hero">
      <span className="learn-hero__layer learn-hero__layer--one" aria-hidden="true" />
      <span className="learn-hero__layer learn-hero__layer--two" aria-hidden="true" />

      <div className="relative z-1 flex flex-col justify-between gap-6 md:flex-row md:items-center">
        <div className="min-w-0 max-w-2xl flex-1 space-y-3">
          {pointer && target ? (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-pearl-100 sm:text-3xl">
                  {pointer.lessonTitle}
                </h1>
                <span className="learn-hero__tag">
                  <Icon name="module" size={13} />
                  <span className="truncate">{pointer.moduleTitle}</span>
                </span>
              </div>
              <div className="max-w-md space-y-1.5">
                <div className="flex items-center justify-between font-mono text-xs tabular-nums text-pearl-200">
                  <span>Lesson progress</span>
                  <span>{pointer.progressPct}% complete</span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Lesson progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(pointer.progressPct)}
                  className="learn-hero__bar"
                >
                  <div
                    className="learn-hero__bar-fill"
                    style={{ width: `${Math.min(100, Math.max(0, pointer.progressPct))}%` }}
                  />
                </div>
              </div>
              <div className="pt-1">
                <Link to={target} className="learn-hero__cta state-layer">
                  <span>
                    {pointer.progressPct >= 100 ? 'Review active lesson' : 'Resume learning'}
                  </span>
                  <Icon name="arrow-right" size={16} />
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold tracking-tight text-pearl-100 sm:text-3xl">
                  Courses
                </h1>
                <span className="learn-hero__tag">
                  <Icon name="terminal" size={13} />
                  {pluralize(totalCourses, 'course', 'courses')}
                </span>
              </div>
              {starterCourse ? (
                <div className="pt-1">
                  <Link
                    to={generatePath(ROUTES.LEARN_COURSE, {
                      courseId: String(starterCourse.courseId),
                    })}
                    className="learn-hero__cta state-layer"
                  >
                    <span className="truncate">Start {starterCourse.title}</span>
                    <Icon name="arrow-right" size={16} />
                  </Link>
                </div>
              ) : null}
            </>
          )}
        </div>

        <div className="learn-hero__orbit hidden md:flex" aria-hidden="true">
          <span className="learn-hero__orbit-center">
            <Icon name="course" size={22} />
          </span>
          <span className="learn-hero__orbit-node learn-hero__orbit-node--n">
            <Icon name="terminal" size={16} />
          </span>
          <span className="learn-hero__orbit-node learn-hero__orbit-node--e">
            <Icon name="container" size={16} />
          </span>
          <span className="learn-hero__orbit-node learn-hero__orbit-node--s">
            <Icon name="layers" size={16} />
          </span>
          <span className="learn-hero__orbit-node learn-hero__orbit-node--w">
            <Icon name="rocket" size={16} />
          </span>
        </div>
      </div>
    </section>
  );
}

function LabCard({ lab }: { lab: LabDto }) {
  const hours = formatDuration({ hours: lab.estimatedHours });

  return (
    <Link
      to={generatePath(ROUTES.LEARN_LAB, { labId: String(lab.labId) })}
      className="block h-full rounded-lg focus-visible:outline-none focus-visible:[box-shadow:var(--focus-ring)]"
    >
      <div className="learn-course-card state-layer">
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <h3 className="line-clamp-2 text-lg font-bold tracking-tight text-card-foreground">
              {lab.labName}
            </h3>
            {lab.isPremium ? (
              <Icon
                name="lock"
                size={18}
                title="Premium lab"
                className="mt-0.5 shrink-0 text-muted"
              />
            ) : (
              <Icon name="terminal" size={18} className="mt-0.5 shrink-0 text-muted" />
            )}
          </div>
          {lab.description ? (
            <p className="line-clamp-3 text-sm leading-relaxed text-muted">{lab.description}</p>
          ) : null}
        </div>
        {lab.difficultyName || hours ? (
          <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-muted">
            {lab.difficultyName ? <span>{lab.difficultyName}</span> : null}
            {hours ? (
              <span className="inline-flex items-center gap-1">
                <Icon name="clock" size={13} />
                {hours}
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
    </Link>
  );
}

function CompletedCourseBanner({
  completedCourse,
  nextCourse,
  onDismiss,
}: {
  completedCourse: LearnerCourseDto;
  nextCourse: LearnerCourseDto | null;
  onDismiss: () => void;
}) {
  const hours = nextCourse ? formatDuration({ hours: nextCourse.estimatedHours }) : null;

  return (
    <section
      aria-label="Course completed"
      className="motion-page flex flex-col justify-between gap-6 rounded-xl border border-paper-line bg-pearl-100 p-6 shadow-xs sm:flex-row sm:items-center"
    >
      <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
        <Icon
          name={nextCourse ? 'check-circle' : 'trophy'}
          filled
          size={32}
          className="shrink-0 text-check-success"
        />
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="truncate text-sm font-medium text-muted">
            {`Completed: ${completedCourse.title}`}
          </span>
          <h2 className="truncate text-2xl font-bold tracking-tight text-card-foreground">
            {nextCourse ? nextCourse.title : 'All available courses completed'}
          </h2>
          {nextCourse ? (
            <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              {nextCourse.difficultyName ? <span>{nextCourse.difficultyName}</span> : null}
              {hours ? (
                <span className="inline-flex items-center gap-1">
                  <Icon name="clock" size={14} />
                  {hours}
                </span>
              ) : null}
              <span>{pluralize(nextCourse.moduleCount, 'module', 'modules')}</span>
              <span>{pluralize(nextCourse.itemCount, 'item', 'items')}</span>
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {nextCourse ? (
          <Button
            variant="primary"
            size="md"
            iconName="arrow-right"
            iconPosition="right"
            href={generatePath(ROUTES.LEARN_COURSE, { courseId: String(nextCourse.courseId) })}
            className="shrink-0 whitespace-nowrap"
          >
            Proceed to next course
          </Button>
        ) : null}
        <IconButton
          icon="x"
          label="Dismiss completed course notice"
          size="sm"
          showTooltip={false}
          onClick={onDismiss}
        />
      </div>
    </section>
  );
}

function ResultCount({
  count,
  singular,
  plural,
}: {
  count: number;
  singular: string;
  plural: string;
}) {
  const shown = Math.round(useCountUp(count) ?? count);
  return (
    <span
      aria-live="polite"
      className="font-mono text-sm font-semibold tabular-nums text-card-foreground"
    >
      {pluralize(shown, singular, plural)}
    </span>
  );
}

/**
 * Learn catalog inspired by DataCamp in our Paper & Ink design system:
 * layered ink hero banner, DevOps topic filters, inline filter bar,
 * and balanced 3-column course cards linking to full course outline pages.
 */
export function LearnPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tab, setTab] = useUrlState<LearnTab>('tab', TAB_IDS, 'all');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const search = useUrlSearch('q');
  const query = search.debouncedValue.toLowerCase();

  const courses = useLearnCourses();
  const labs = useLabCatalog(tab === 'labs');
  const coursesProgress = useCoursesProgress();
  const continuePointer = useContinueLearningPointer();

  const courseList = useMemo(() => courses.data ?? [], [courses.data]);

  const topicOptions = useMemo(() => {
    const seen = new Set<string>();
    for (const course of courseList) {
      const { topic } = getCourseDomainMeta({
        slug: course.slug,
        title: course.title,
        categoryName: course.categoryName,
      });
      seen.add(topic);
    }
    return ['all', ...Array.from(seen)];
  }, [courseList]);

  if (tab === 'labs' ? labs.isPending : courses.isPending) {
    return <LearnPageSkeleton />;
  }

  const progressById = new Map<number, CourseProgressDto>(
    (coursesProgress.data ?? []).map((row): [number, CourseProgressDto] => [row.courseId, row]),
  );

  const completedCourseParam = Number(searchParams.get('completedCourse'));
  const completedCourseId =
    Number.isInteger(completedCourseParam) && completedCourseParam > 0
      ? completedCourseParam
      : null;
  const completedCourse =
    completedCourseId !== null
      ? (courseList.find((course) => course.courseId === completedCourseId) ?? null)
      : null;
  const completedCourseIdx = completedCourse
    ? courseList.findIndex((course) => course.courseId === completedCourse.courseId)
    : -1;
  const nextRecommendedCourse =
    completedCourse !== null
      ? (courseList
          .slice(completedCourseIdx + 1)
          .find((course) => !progressById.get(course.courseId)?.isCompleted) ??
        courseList.find(
          (course) =>
            course.courseId !== completedCourse.courseId &&
            !progressById.get(course.courseId)?.isCompleted,
        ) ??
        null)
      : null;

  const dismissCompletedBanner = () => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete('completedCourse');
        return next;
      },
      { replace: true },
    );
  };

  const visibleCourses = courseList.filter((course) => {
    const progress = progressById.get(course.courseId);
    const matchesStatus =
      tab === 'completed'
        ? Boolean(progress?.isCompleted)
        : tab === 'in-progress'
          ? Boolean(
              progress &&
              !progress.isCompleted &&
              (progress.completedLessonCount > 0 || progress.progressPercentage > 0),
            )
          : true;

    const { topic } = getCourseDomainMeta({
      slug: course.slug,
      title: course.title,
      categoryName: course.categoryName,
    });
    const matchesTopic = selectedTopic === 'all' || topic === selectedTopic;

    return (
      matchesStatus &&
      matchesTopic &&
      matchesQuery(
        query,
        course.title,
        course.description,
        course.slug,
        course.difficultyName,
        course.categoryName,
        course.instructorName,
      )
    );
  });

  const visibleLabs = (labs.data ?? []).filter((lab) =>
    matchesQuery(query, lab.labName, lab.description, lab.slug, lab.difficultyName),
  );

  const clearFilters = () => {
    search.setValue('');
    setSelectedTopic('all');
  };

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-6 pb-14">
      {completedCourse ? (
        <CompletedCourseBanner
          completedCourse={completedCourse}
          nextCourse={nextRecommendedCourse}
          onDismiss={dismissCompletedBanner}
        />
      ) : (
        <LearnHero
          pointer={continuePointer.data ?? null}
          starterCourse={courseList[0] ?? null}
          totalCourses={courseList.length}
        />
      )}

      {tab !== 'labs' && topicOptions.length > 2 ? (
        <nav aria-label="Course topics" className="flex flex-wrap items-center gap-2">
          {topicOptions.map((topic) => (
            <button
              key={topic}
              type="button"
              className="learn-topic-pill state-layer"
              data-active={selectedTopic === topic ? 'true' : 'false'}
              aria-pressed={selectedTopic === topic}
              onClick={() => setSelectedTopic(topic)}
            >
              {topic === 'all' ? 'All topics' : topic}
            </button>
          ))}
        </nav>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ResultCount
          count={tab === 'labs' ? visibleLabs.length : visibleCourses.length}
          singular={tab === 'labs' ? 'lab' : 'course'}
          plural={tab === 'labs' ? 'labs' : 'courses'}
        />

        <div className="flex flex-wrap items-center gap-3">
          <SearchInput
            value={search.value}
            onValueChange={search.setValue}
            label="Search courses and labs"
            shortcut
            className="w-full sm:w-72"
          />
          <TabSwitcher
            items={FILTER_TABS}
            value={tab}
            onChange={setTab}
            ariaLabel="Learn filter"
            idPrefix="learn"
          />
        </div>
      </div>

      {tab !== 'labs' ? (
        courses.isError ? (
          <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
        ) : visibleCourses.length === 0 ? (
          courseList.length === 0 ? (
            <EmptyState icon="course" title="Nothing published yet" />
          ) : query || selectedTopic !== 'all' ? (
            <EmptyState
              icon="search"
              title="No matching courses"
              action={
                <Button variant="secondary" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon="course"
              title={
                tab === 'completed'
                  ? 'No completed courses yet'
                  : tab === 'in-progress'
                    ? 'No courses in progress yet'
                    : 'Nothing published yet'
              }
            />
          )
        ) : (
          <ul
            key={`${tab}-${selectedTopic}`}
            className="enter-stagger grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
          >
            {visibleCourses.map((course) => (
              <li key={course.courseId} className="h-full">
                <CourseCard
                  course={course}
                  progress={progressById.get(course.courseId) ?? null}
                  to={generatePath(ROUTES.LEARN_COURSE, { courseId: String(course.courseId) })}
                />
              </li>
            ))}
          </ul>
        )
      ) : labs.isError ? (
        <ErrorState error={labs.error} onRetry={() => void labs.refetch()} />
      ) : visibleLabs.length === 0 ? (
        (labs.data ?? []).length === 0 ? (
          <EmptyState icon="lab" title="No labs published yet" />
        ) : (
          <EmptyState
            icon="search"
            title="No matching labs"
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        )
      ) : (
        <ul
          key={`${tab}-${selectedTopic}`}
          className="enter-stagger grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
        >
          {visibleLabs.map((lab) => (
            <li key={lab.labId} className="h-full">
              <LabCard lab={lab} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default LearnPage;
