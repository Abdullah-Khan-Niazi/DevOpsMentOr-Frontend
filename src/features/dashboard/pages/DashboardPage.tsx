import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { generatePath, Link, Navigate } from 'react-router-dom';
import {
  Button,
  EmptyState,
  ErrorState,
  NotionPage,
  NotionTitle,
  ProgressBar,
  TabSwitcher,
  type TabSwitcherItem,
  Truncate,
} from '@/shared/components';
import { Icon, type IconName } from '@/shared/components/Icon';
import { ROUTES } from '@/shared/constants';
import { cn, formatDisplayName, formatDuration, formatNumber, pluralize } from '@/shared/utils';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { AnimatedNumber } from '@/features/achievements/components/AnimatedNumber';
import { useGamificationProfile } from '@/features/achievements/hooks/useGamification';
import { useGamificationSummary } from '@/features/achievements/hooks/useGamificationSummary';
import { DevOpsDomainArt } from '@/features/curriculum/components/learn/DevOpsDomainArt';
import { useLearnCourses } from '@/features/curriculum/hooks/useCurriculum';
import { useMyClass } from '@/features/enrollment/hooks';
import { AiMentorDrawer } from '@/features/labs/components/AiMentorDrawer';
import { MentorOrb } from '@/features/labs/components/MentorOrb';
import {
  useActivityHistory,
  useContinueLearningPointer,
  useCoursesProgress,
} from '@/features/progress/hooks';
import type { ContinueLearningPointerDto } from '@/features/progress/types';
import {
  DashboardContinueSkeleton,
  DashboardCoursesSkeleton,
  DashboardMetricsSkeleton,
  DashboardStreakSkeleton,
} from './DashboardPageSkeleton';
import '../styles/dashboard.css';

const SECTION_TITLE_CLASS = 'text-base font-bold tracking-tight text-card-foreground';
const CARD_CLASS = 'rounded-lg border border-paper-line bg-pearl-100 p-5 shadow-xs';
const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const ACTIVITY_LIMIT = 30;
const COURSE_CARDS = 4;

type CourseFilterTab = 'all' | 'in-progress' | 'completed';

interface MentorLaunchContext {
  lessonId?: number;
  labId?: number;
}

const COURSE_FILTER_TABS: ReadonlyArray<TabSwitcherItem<CourseFilterTab>> = [
  { id: 'all', label: 'All', icon: 'course' },
  { id: 'in-progress', label: 'In progress', icon: 'play' },
  { id: 'completed', label: 'Completed', icon: 'check-circle' },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/** YYYY-MM-DD in the viewer's local time zone (toISOString would shift the day via UTC). */
function toLocalDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Get the 7 dates of the current week (Sunday to Saturday) in YYYY-MM-DD */
function getCurrentWeekDates(): string[] {
  const now = new Date();
  const currentDay = now.getDay();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - currentDay);

  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek);
    d.setDate(startOfWeek.getDate() + i);
    dates.push(toLocalDateKey(d));
  }
  return dates;
}

/** Route for the continue pointer, by item kind (C§4.3). */
function continuePath(pointer: ContinueLearningPointerDto): string {
  if (pointer.kind === 'quiz' && pointer.quizId !== null) {
    return ROUTES.LEARN_QUIZ.replace(':quizId', String(pointer.quizId));
  }
  if (pointer.kind === 'lab' && pointer.labId !== null) {
    return `${ROUTES.LEARN_LAB.replace(':labId', String(pointer.labId))}?itemId=${pointer.lessonId}`;
  }
  return ROUTES.LEARN_LESSON.replace(':lessonId', String(pointer.lessonId));
}

interface MetricCard {
  key: string;
  icon: IconName;
  value: ReactNode;
  label: string;
  to: string;
  alt: boolean;
}

/** XP balance, total earned, rank, streak, badges and lessons done, each a link to its detail page. */
function SummaryMetrics() {
  const summary = useGamificationSummary();
  const profile = useGamificationProfile();
  const progress = useCoursesProgress();
  if (summary.fetchStatus === 'idle' && summary.isPending) return null;
  if (summary.isPending) return <DashboardMetricsSkeleton />;
  if (summary.isError) {
    return (
      <div className="w-full sm:w-auto">
        <ErrorState compact error={summary.error} onRetry={() => void summary.refetch()} />
      </div>
    );
  }
  const data = summary.data;
  if (!data) return null;

  const cards: MetricCard[] = [
    {
      key: 'balance',
      icon: 'zap',
      value: <AnimatedNumber value={data.balance} />,
      label: 'XP balance',
      to: ROUTES.ACHIEVEMENTS,
      alt: false,
    },
    {
      key: 'earned',
      icon: 'award',
      value: <AnimatedNumber value={data.totalEarned} />,
      label: 'Total XP',
      to: ROUTES.ACHIEVEMENTS,
      alt: true,
    },
  ];
  if (data.globalRank !== null) {
    cards.push({
      key: 'rank',
      icon: 'leaderboard',
      value: `#${formatNumber(data.globalRank)}`,
      label: 'Global rank',
      to: ROUTES.LEADERBOARD,
      alt: false,
    });
  }
  cards.push({
    key: 'streak',
    icon: 'streak',
    value: <AnimatedNumber value={data.currentStreakDays} />,
    label: 'Day streak',
    to: ROUTES.ACHIEVEMENTS,
    alt: true,
  });
  if (profile.data) {
    cards.push({
      key: 'badges',
      icon: 'medal',
      value: <AnimatedNumber value={profile.data.badges.length} />,
      label: 'Badges',
      to: ROUTES.ACHIEVEMENTS,
      alt: false,
    });
  }
  if (progress.data) {
    cards.push({
      key: 'lessons',
      icon: 'lesson',
      value: (
        <AnimatedNumber
          value={progress.data.reduce((sum, course) => sum + course.completedLessonCount, 0)}
        />
      ),
      label: 'Lessons done',
      to: ROUTES.LEARN,
      alt: true,
    });
  }

  return (
    <div className="enter-stagger grid w-full grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => (
        <Link key={card.key} to={card.to} className="dash-kpi-card state-layer">
          <span
            className={cn('dash-kpi-card__shade', card.alt && 'dash-kpi-card__shade--alt')}
            aria-hidden="true"
          />
          <span className="dash-kpi-card__inner-ring" aria-hidden="true" />
          <Icon name={card.icon} size={18} className="relative z-1 shrink-0 text-ink" />
          <div className="relative z-1 min-w-0">
            <div className="truncate text-base font-bold leading-tight tabular-nums text-card-foreground">
              {card.value}
            </div>
            <div className="truncate text-xs font-medium text-muted">{card.label}</div>
          </div>
        </Link>
      ))}
    </div>
  );
}

/** Enrolled class context card (org students only). */
function ClassCard({
  className,
  organizationName,
}: {
  className: string;
  organizationName: string;
}) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-lg border border-paper-line bg-pearl-100 px-5 py-3.5 shadow-xs sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-center gap-3">
        <Icon name="my-class" size={18} className="shrink-0 text-card-foreground" />
        <div className="min-w-0">
          <Truncate as="p" className="text-sm font-bold text-card-foreground">
            {className}
          </Truncate>
          <Truncate as="p" className="text-xs text-muted">
            {formatDisplayName(organizationName)}
          </Truncate>
        </div>
      </div>
      <Button variant="secondary" size="sm" href={ROUTES.STUDENT_MY_CLASS}>
        View class
      </Button>
    </div>
  );
}

/** Continue learning card with concave top-right notched cutout (Outline + AI Mentor). */
function ContinueSection({
  onOpenMentor,
}: {
  onOpenMentor: (context: MentorLaunchContext) => void;
}) {
  const pointerQuery = useContinueLearningPointer();
  const catalogQuery = useLearnCourses(pointerQuery.data === null);

  if (pointerQuery.isPending) return <DashboardContinueSkeleton />;

  const pointer = pointerQuery.data ?? null;
  const starterCourse = pointer === null ? (catalogQuery.data?.[0] ?? null) : null;

  return (
    <section className="space-y-3">
      <h2 className={SECTION_TITLE_CLASS}>Continue learning</h2>

      {pointerQuery.isError ? (
        <ErrorState error={pointerQuery.error} onRetry={() => void pointerQuery.refetch()} />
      ) : pointer !== null ? (
        <div className="dash-continue-card motion-lift">
          <div className="dash-continue-notch">
            <button
              type="button"
              className="dash-continue-notch__btn dash-continue-notch__btn--accent state-layer has-tooltip"
              data-tooltip="Ask AI Mentor"
              aria-label="Ask AI Mentor about current lesson"
              onClick={() =>
                onOpenMentor({
                  lessonId: pointer.lessonId,
                  labId: pointer.labId ?? undefined,
                })
              }
            >
              <Icon name="mentor" size={18} />
            </button>
            <Link
              to={generatePath(ROUTES.LEARN_COURSE, { courseId: String(pointer.courseId) })}
              className="dash-continue-notch__btn state-layer has-tooltip"
              data-tooltip="Course outline"
              aria-label="Open course outline"
            >
              <Icon name="curriculum" size={18} />
            </Link>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <DevOpsDomainArt title={pointer.moduleTitle} variant="hero" />

            <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:pr-24">
              <h3
                className="line-clamp-2 text-xl font-bold tracking-tight text-card-foreground"
                title={pointer.lessonTitle}
              >
                {pointer.lessonTitle}
              </h3>
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
                <Icon name="module" size={14} className="shrink-0" />
                <Truncate>{pointer.moduleTitle}</Truncate>
              </p>
              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div className="min-w-[11rem] max-w-xs flex-1 space-y-1.5">
                  <p className="font-mono text-xs tabular-nums text-muted">
                    {pointer.progressPct}% of course completed
                  </p>
                  <ProgressBar value={pointer.progressPct} label="Continue learning progress" />
                </div>
                <Button
                  variant="primary"
                  size="md"
                  iconName="arrow-right"
                  iconPosition="right"
                  href={continuePath(pointer)}
                  className="shrink-0 whitespace-nowrap"
                >
                  {pointer.progressPct >= 100 ? 'Review' : 'Resume learning'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : starterCourse !== null ? (
        <div className="dash-continue-card motion-lift">
          <div className="dash-continue-notch">
            <button
              type="button"
              className="dash-continue-notch__btn dash-continue-notch__btn--accent state-layer has-tooltip"
              data-tooltip="Ask AI Mentor"
              aria-label="Ask AI Mentor"
              onClick={() => onOpenMentor({})}
            >
              <Icon name="mentor" size={18} />
            </button>
            <Link
              to={generatePath(ROUTES.LEARN_COURSE, { courseId: String(starterCourse.courseId) })}
              className="dash-continue-notch__btn state-layer has-tooltip"
              data-tooltip="Course outline"
              aria-label="Open course outline"
            >
              <Icon name="curriculum" size={18} />
            </Link>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <DevOpsDomainArt
              slug={starterCourse.slug}
              title={starterCourse.title}
              categoryName={starterCourse.categoryName}
              variant="hero"
            />

            <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:pr-24">
              <h3
                className="line-clamp-2 text-xl font-bold tracking-tight text-card-foreground"
                title={starterCourse.title}
              >
                {starterCourse.title}
              </h3>
              <p className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
                {starterCourse.difficultyName ? <span>{starterCourse.difficultyName}</span> : null}
                {starterCourse.moduleCount > 0 ? (
                  <span>{pluralize(starterCourse.moduleCount, 'module', 'modules')}</span>
                ) : null}
              </p>
              <div className="flex items-center justify-end pt-1">
                <Button
                  variant="primary"
                  size="md"
                  iconName="arrow-right"
                  iconPosition="right"
                  href={generatePath(ROUTES.LEARN_COURSE, {
                    courseId: String(starterCourse.courseId),
                  })}
                  className="shrink-0 whitespace-nowrap"
                >
                  Start course
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className={CARD_CLASS}>
          <EmptyState
            icon="lesson"
            title="No courses available yet"
            action={
              <Button variant="secondary" size="sm" href={ROUTES.LEARN}>
                Browse courses
              </Button>
            }
          />
        </div>
      )}
    </section>
  );
}

/** Recommended courses (2x2 compact grid matching the reference composition with DevOps layered art). */
function CoursesSection() {
  const [filter, setFilter] = useState<CourseFilterTab>('all');
  const progressQuery = useCoursesProgress();
  const catalogQuery = useLearnCourses();

  if (progressQuery.isPending && catalogQuery.isPending) return <DashboardCoursesSkeleton />;

  const progressMap = new Map((progressQuery.data ?? []).map((item) => [item.courseId, item]));
  const catalog = catalogQuery.data ?? [];

  const merged =
    catalog.length > 0
      ? catalog.map((course) => {
          const prog = progressMap.get(course.courseId);
          return {
            courseId: course.courseId,
            slug: course.slug,
            title: course.title,
            categoryName: course.categoryName,
            difficultyName: course.difficultyName,
            estimatedHours: course.estimatedHours,
            totalItems: prog?.totalLessons ?? course.itemCount,
            completedItems: prog?.completedLessonCount ?? 0,
            progressPercentage: prog?.progressPercentage ?? 0,
            isCompleted: prog?.isCompleted ?? false,
            started: Boolean(
              prog && (prog.completedLessonCount > 0 || prog.progressPercentage > 0),
            ),
          };
        })
      : (progressQuery.data ?? []).map((prog) => ({
          courseId: prog.courseId,
          slug: null as string | null,
          title: prog.courseTitle,
          categoryName: null as string | null,
          difficultyName: null as string | null,
          estimatedHours: 0,
          totalItems: prog.totalLessons,
          completedItems: prog.completedLessonCount,
          progressPercentage: prog.progressPercentage,
          isCompleted: prog.isCompleted,
          started: true,
        }));

  const visible = merged
    .filter((item) => {
      if (filter === 'in-progress') return item.started && !item.isCompleted;
      if (filter === 'completed') return item.isCompleted;
      return true;
    })
    .slice(0, COURSE_CARDS);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={SECTION_TITLE_CLASS}>Recommended for you</h2>
        <TabSwitcher
          items={COURSE_FILTER_TABS}
          value={filter}
          onChange={setFilter}
          ariaLabel="Filter recommended courses"
          size="sm"
        />
      </div>

      {progressQuery.isError && catalogQuery.isError ? (
        <ErrorState
          error={progressQuery.error ?? catalogQuery.error}
          onRetry={() => {
            void progressQuery.refetch();
            void catalogQuery.refetch();
          }}
        />
      ) : visible.length === 0 ? (
        <div className={CARD_CLASS}>
          <EmptyState
            icon="course"
            title={
              filter === 'completed'
                ? 'No completed courses yet'
                : filter === 'in-progress'
                  ? 'No courses in progress yet'
                  : 'No courses available yet'
            }
          />
        </div>
      ) : (
        <div className="enter-stagger grid grid-cols-1 gap-4 sm:grid-cols-2">
          {visible.map((course) => {
            const hours = formatDuration({ hours: course.estimatedHours });
            return (
              <Link
                key={course.courseId}
                to={generatePath(ROUTES.LEARN_COURSE, { courseId: String(course.courseId) })}
                className="dash-course-card state-layer press-squish motion-lift"
              >
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4
                        className="line-clamp-2 text-base font-bold leading-snug tracking-tight text-card-foreground"
                        title={course.title}
                      >
                        {course.title}
                      </h4>
                      {course.isCompleted ? (
                        <Icon
                          name="check-circle"
                          filled
                          size={16}
                          title="Course completed"
                          className="mt-0.5 shrink-0 text-check-success"
                        />
                      ) : null}
                    </div>
                    <p className="inline-flex items-center gap-1.5 font-mono text-xs tabular-nums text-muted">
                      <span>{course.difficultyName ?? 'Core'}</span>
                      {hours ? <span>· {hours}</span> : null}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <ProgressBar
                      value={course.progressPercentage}
                      label={`${course.title} progress`}
                      size="sm"
                    />
                    <div className="flex items-center justify-between font-mono text-xs tabular-nums text-muted">
                      <span>
                        {formatNumber(course.completedItems)} / {formatNumber(course.totalItems)}{' '}
                        items
                      </span>
                      <span>{course.progressPercentage}%</span>
                    </div>
                  </div>
                </div>

                <DevOpsDomainArt
                  slug={course.slug}
                  title={course.title}
                  categoryName={course.categoryName}
                  variant="card"
                  className="self-center"
                />
              </Link>
            );
          })}
        </div>
      )}

      <Button
        variant="secondary"
        size="md"
        iconName="arrow-right"
        iconPosition="right"
        href={ROUTES.LEARN}
        className="w-full justify-center"
      >
        See all courses
      </Button>
    </section>
  );
}

/** Streak count, 7-day tracker, active course breakdown, and achievements link. */
function StreakCard() {
  const summary = useGamificationSummary();
  const activity = useActivityHistory(ACTIVITY_LIMIT);
  const coursesQuery = useCoursesProgress();
  const weekDates = useMemo(() => getCurrentWeekDates(), []);
  const todayKey = toLocalDateKey(new Date());

  const activeDates = useMemo(
    () => new Set((activity.data ?? []).map((item) => toLocalDateKey(new Date(item.createdAt)))),
    [activity.data],
  );

  if (activity.isPending) return <DashboardStreakSkeleton />;

  const streakDays = summary.data?.currentStreakDays ?? null;
  const activeCourses = (coursesQuery.data ?? []).slice(0, 4);

  return (
    <div className={cn(CARD_CLASS, 'space-y-5')}>
      {activity.isError ? (
        <ErrorState compact error={activity.error} onRetry={() => void activity.refetch()} />
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className={SECTION_TITLE_CLASS}>
                {streakDays === 0 ? 'No streak yet' : 'You\u2019re on a'}
              </h3>
              {streakDays !== null ? (
                <div className="text-xl font-bold tracking-tight text-card-foreground">
                  {streakDays === 0
                    ? 'Learn today to start one'
                    : `${pluralize(streakDays, 'day', 'days')} streak`}
                </div>
              ) : null}
            </div>
            {streakDays !== null ? (
              <div className="flex items-center gap-1.5 text-2xl font-bold tabular-nums text-card-foreground">
                <Icon name="streak" size={24} filled={streakDays > 0} />
                <AnimatedNumber value={streakDays} />
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {weekDates.map((dateStr, idx) => {
              const isActive = activeDates.has(dateStr);
              const isToday = dateStr === todayKey;

              return (
                <div
                  key={dateStr}
                  className="enter-scale flex flex-col items-center gap-1"
                  title={`${dateStr}${isActive ? ', active' : ''}`}
                  style={{ '--i': idx } as CSSProperties}
                >
                  <div
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold dash-streak-day',
                      isActive
                        ? 'scale-105 bg-ink text-pearl-100 shadow-xs'
                        : isToday
                          ? 'border-2 border-dashed border-ink text-ink'
                          : 'border border-paper-line bg-paper text-muted',
                    )}
                  >
                    {isActive ? <Icon name="zap" size={14} /> : WEEKDAY_LABELS[idx]}
                  </div>
                </div>
              );
            })}
          </div>

          {activeCourses.length > 0 ? (
            <div className="space-y-3">
              {activeCourses.map((course) => (
                <div key={course.courseId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <Truncate className="font-semibold text-card-foreground">
                      {course.courseTitle}
                    </Truncate>
                    <span className="shrink-0 font-mono tabular-nums text-muted">
                      {course.progressPercentage}%
                    </span>
                  </div>
                  <ProgressBar
                    value={course.progressPercentage}
                    label={`${course.courseTitle} progress`}
                    size="sm"
                  />
                </div>
              ))}
            </div>
          ) : null}

          <div>
            <Link
              to={ROUTES.ACHIEVEMENTS}
              className="state-layer hit-area press-squish -mx-2 inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-semibold text-card-foreground hover:underline"
            >
              <span>View more details</span>
              <Icon name="arrow-right" size={14} />
            </Link>
          </div>
        </>
      )}
    </div>
  );
}

/** Interactive multi-shade ink AI Mentor card featuring the live Saturn-to-X MentorOrb. */
function MentorOrbCard({ onOpen, isOpen }: { onOpen: () => void; isOpen: boolean }) {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className="dash-mentor-card"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <span className="dash-mentor-card__layer dash-mentor-card__layer--one" aria-hidden="true" />
      <span className="dash-mentor-card__layer dash-mentor-card__layer--two" aria-hidden="true" />

      <div className="relative z-1 flex items-center justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <h3 className="text-lg font-bold tracking-tight text-pearl-100">AI Mentor</h3>
          <p className="text-sm text-pearl-200">
            Instant CLI guidance, debugging help, and concept breakdowns.
          </p>
        </div>
        <MentorOrb
          state={isOpen ? 'listening' : hovered ? 'doodling' : 'rest'}
          size="lg"
          hovered={hovered}
        />
      </div>

      <button
        type="button"
        className="dash-mentor-card__cta state-layer hit-area press-squish"
        onClick={onOpen}
      >
        <span>Ask AI Mentor</span>
        <Icon name="arrow-right" size={16} />
      </button>
    </div>
  );
}

/** SCR-F5-01: Learner dashboard matching Quixel structure in our Paper & Ink design system. */
function LearnerDashboard() {
  const user = useAuthStore((state) => state.user);
  const roles = new Set(user?.roles ?? []);
  const myClassQuery = useMyClass(roles.has('org_student'));
  const enrolledClass = myClassQuery.data ?? null;

  const [mentorContext, setMentorContext] = useState<MentorLaunchContext | null>(null);

  const greeting = getGreeting();
  const userName = user?.fullName || user?.username || 'Learner';

  return (
    <div className="flex w-full min-w-0 max-w-full flex-1 flex-col gap-6 pb-14">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <h1 className="text-3xl font-bold tracking-tight text-card-foreground">
          {greeting}, {userName}!
        </h1>
        <SummaryMetrics />
      </div>

      {enrolledClass ? (
        <ClassCard
          className={enrolledClass.className}
          organizationName={enrolledClass.organizationName}
        />
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-8">
          <ContinueSection onOpenMentor={(ctx) => setMentorContext(ctx)} />
          <CoursesSection />
        </div>

        <div className="enter-stagger min-w-0 space-y-5 lg:col-span-4">
          <StreakCard />
          <MentorOrbCard onOpen={() => setMentorContext({})} isOpen={mentorContext !== null} />
        </div>
      </div>

      {mentorContext !== null ? (
        <AiMentorDrawer
          open
          lessonId={mentorContext.lessonId}
          labId={mentorContext.labId}
          onClose={() => setMentorContext(null)}
        />
      ) : null}
    </div>
  );
}

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);

  if (user) {
    const roles = new Set(user.roles ?? []);
    const permissions = new Set(user.permissions ?? []);

    if (roles.has('platform_admin') || permissions.has('platform.admin.access')) {
      return <Navigate to={ROUTES.ADMIN_DASHBOARD} replace />;
    }
  }

  const hasProgressRead = (user?.permissions ?? []).includes('progress.self.read');

  if (hasProgressRead) return <LearnerDashboard />;

  return (
    <NotionPage>
      <NotionTitle
        icon="dashboard"
        title="Dashboard"
        description="Your learning overview appears here once you have access."
      />
      <EmptyState
        icon="lock"
        title="Nothing to show yet"
        message="Upgrade to a learner account to see your progress."
        action={
          user?.roles?.includes('guest') ? (
            <Button variant="primary" href={ROUTES.BILLING}>
              Upgrade
            </Button>
          ) : (
            <Button variant="secondary" href={user ? ROUTES.LEARN : ROUTES.LOGIN}>
              {user ? 'Browse courses' : 'Sign in'}
            </Button>
          )
        }
      />
    </NotionPage>
  );
}
