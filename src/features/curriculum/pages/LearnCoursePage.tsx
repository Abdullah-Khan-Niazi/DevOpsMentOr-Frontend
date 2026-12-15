import { useState } from 'react';
import { Link, generatePath, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Collapsible,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Markdown,
  PageHeader,
  ProgressBar,
  Spinner,
  Truncate,
} from '@/shared/components';
import { QUERY_KEYS, ROUTES } from '@/shared/constants';
import { getStatusCode } from '@/shared/services';
import {
  cn,
  formatDisplayName,
  formatDuration,
  formatNumber,
  getInitials,
  pluralize,
  safeHttpUrl,
} from '@/shared/utils';
import {
  useCourseModulesProgress,
  useCourseProgressById,
  useModuleItemsProgress,
} from '@/features/progress/hooks/useProgress';
import { progressService } from '@/features/progress/services';
import type { ModuleItemProgressDto, ModuleProgressSummary } from '@/features/progress/types';
import { CommentThread, ReportModal, ReviewSection } from '@/features/community';
import { AccessDeniedState } from '../components/learn/AccessDeniedState';
import { CourseResourcesPanel } from '../components/learn/CourseResourcesPanel';
import { DevOpsDomainArt } from '../components/learn/DevOpsDomainArt';
import { ModuleItemRow } from '../components/learn/ModuleItemRow';
import { useLearnCourse, useLearnModuleItems } from '../hooks/useCurriculum';
import type { ModuleDto, ModuleItemDto } from '../types';
import { LearnCoursePageSkeleton } from './LearnCoursePageSkeleton';
import '../styles/curriculum.css';

function parseId(raw: string | undefined): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/** Route for a module item by kind, or null when the item has no destination. */
function itemRoute(item: ModuleItemDto): string | null {
  if (item.kind === 'lab') {
    return item.lab
      ? `${generatePath(ROUTES.LEARN_LAB, { labId: String(item.lab.labId) })}?itemId=${item.itemId}`
      : null;
  }
  if (item.kind === 'quiz') {
    return item.quiz ? generatePath(ROUTES.LEARN_QUIZ, { quizId: String(item.quiz.quizId) }) : null;
  }
  return generatePath(ROUTES.LEARN_LESSON, { lessonId: String(item.itemId) });
}

/** First incomplete item of the module (in spine order), else the first item. */
function findResumeItem(
  items: ModuleItemDto[] | undefined,
  progress: Array<{ itemId: number; isCompleted: boolean }> | undefined,
): ModuleItemDto | null {
  if (!items || items.length === 0) return null;
  const ordered = [...items].sort((a, b) => a.position - b.position);
  const completed = new Set(
    (progress ?? []).filter((row) => row.isCompleted).map((row) => row.itemId),
  );
  return ordered.find((item) => !completed.has(item.itemId)) ?? ordered[0];
}

function ModuleSyllabusCard({
  index,
  module,
  progress,
  locked,
  defaultOpen,
}: {
  index: number;
  module: ModuleDto;
  progress?: ModuleProgressSummary;
  locked: boolean;
  defaultOpen: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = `course-module-panel-${module.moduleId}`;
  const duration = formatDuration({ minutes: module.estimatedMinutes });
  const completed = progress?.isCompleted === true;
  const pct = progress?.progressPercentage ?? 0;

  const itemsQuery = useLearnModuleItems(module.moduleId, open);
  const itemProgressQuery = useQuery({
    queryKey: QUERY_KEYS.progress.moduleItems(module.moduleId),
    queryFn: () => progressService.getModuleItemsProgress(module.moduleId),
    enabled: open && !locked,
    retry: false,
  });

  const itemProgressMap = new Map<number, ModuleItemProgressDto>(
    (itemProgressQuery.data ?? []).map((row) => [row.itemId, row]),
  );

  const statusLabel = locked
    ? 'Locked'
    : completed
      ? 'Completed'
      : pct > 0
        ? 'In progress'
        : 'Available';

  return (
    <article
      className={cn(
        'rounded-xl border border-paper-line bg-pearl-100 p-5 shadow-xs [transition:box-shadow_var(--motion-color)]',
        locked ? 'opacity-75' : 'hover:shadow-sm',
      )}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span
            aria-hidden="true"
            className={cn(
              'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold',
              completed
                ? 'bg-check-success text-pearl-100'
                : 'border border-paper-line bg-paper text-ink',
            )}
          >
            {completed ? <Icon name="check" size={14} /> : index + 1}
          </span>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-base font-bold tracking-tight text-card-foreground sm:text-lg">
                {module.title}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-muted">
              <span>{statusLabel}</span>
              {duration ? <span>{duration}</span> : null}
              <span>{pluralize(module.lessonCount, 'item', 'items')}</span>
            </div>
          </div>
        </div>

        {!locked ? (
          <div className="flex shrink-0 items-center gap-2.5 sm:pt-1">
            <ProgressBar
              value={pct}
              label={`${module.title} progress`}
              size="sm"
              className="w-28"
            />
            <span className="w-9 text-right font-mono text-xs tabular-nums text-muted">{pct}%</span>
          </div>
        ) : (
          <Icon name="lock" size={18} title="Locked" className="shrink-0 text-muted" />
        )}
      </div>

      {module.description ? (
        <p className="mt-3 text-sm leading-relaxed text-muted">{module.description}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((value) => !value)}
          className="state-layer hit-area press-squish inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-sm font-medium text-ink focus-visible:outline-none focus-visible:[box-shadow:var(--focus-ring)]"
        >
          <span>{open ? 'Hide module details' : 'View module details'}</span>
          <Icon name="chevron-down" size={16} disclosure className="shrink-0 text-ink" />
        </button>

        {!locked ? (
          <Button
            variant={completed ? 'secondary' : 'primary'}
            size="sm"
            href={generatePath(ROUTES.LEARN_MODULE, { moduleId: String(module.moduleId) })}
          >
            {completed ? 'Review module' : pct > 0 ? 'Continue module' : 'Start module'}
          </Button>
        ) : null}
      </div>

      <Collapsible open={open} id={panelId}>
        <div className="pt-4">
          {itemsQuery.isPending ? (
            <div className="flex items-center gap-2 py-3 text-sm text-muted">
              <Spinner />
              <span>Loading module items…</span>
            </div>
          ) : itemsQuery.isError ? (
            <ErrorState
              compact
              error={itemsQuery.error}
              onRetry={() => void itemsQuery.refetch()}
            />
          ) : (itemsQuery.data ?? []).length === 0 ? (
            <p className="py-2 text-sm text-muted">No items published in this module.</p>
          ) : (
            <ul className="enter-stagger flex flex-col gap-1">
              {(itemsQuery.data ?? []).map((item) => (
                <li key={item.itemId}>
                  <ModuleItemRow
                    item={item}
                    progress={itemProgressMap.get(item.itemId)}
                    locked={locked}
                    to={itemRoute(item)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </Collapsible>
    </article>
  );
}

function NotFoundState() {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-6">
      <PageHeader title="Course" backTo={ROUTES.LEARN} />
      <EmptyState
        icon="search"
        title="Course not found"
        action={
          <Button variant="secondary" onClick={() => navigate(ROUTES.LEARN)}>
            Back to Learn
          </Button>
        }
      />
    </div>
  );
}

/**
 * DataCamp-inspired Paper & Ink Course Detail page: multi-shade ink hero banner,
 * learning objectives, expandable syllabus modules, and sticky R2 Resources + Instructor sidebar.
 */
export function LearnCoursePage() {
  const navigate = useNavigate();
  const { courseId: rawCourseId } = useParams();
  const courseId = parseId(rawCourseId);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const detail = useLearnCourse(courseId);
  const courseProgress = useCourseProgressById(courseId);
  const moduleProgress = useCourseModulesProgress(courseId);

  const data = detail.data;
  const canAccess = data?.access.canAccess === true;
  const modules = data?.modules ?? [];
  const progressByModule = new Map<number, ModuleProgressSummary>(
    (moduleProgress.data ?? []).map((row): [number, ModuleProgressSummary] => [row.moduleId, row]),
  );
  const resumeModule =
    modules.find((module) => !progressByModule.get(module.moduleId)?.isCompleted) ??
    modules[0] ??
    null;

  const resumeItems = useLearnModuleItems(resumeModule?.moduleId ?? null, canAccess);
  const resumeProgress = useModuleItemsProgress(resumeModule?.moduleId ?? null, canAccess);
  const resumeItem = findResumeItem(resumeItems.data, resumeProgress.data);
  const startTarget = resumeItem ? itemRoute(resumeItem) : null;
  const started = (courseProgress.data?.progressPercentage ?? 0) > 0;

  if (courseId === null) return <NotFoundState />;

  if (detail.isError) {
    if (getStatusCode(detail.error) === 404) return <NotFoundState />;
    return (
      <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-6">
        <PageHeader title="Course" backTo={ROUTES.LEARN} />
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      </div>
    );
  }

  if (detail.isPending || !data) return <LearnCoursePageSkeleton />;

  const { course, access } = data;
  const objectives = course.learningObjectives ?? [];
  const prerequisites = course.prerequisites ?? [];
  const hours = formatDuration({ hours: course.estimatedHours });
  const totalItems = modules.reduce((sum, mod) => sum + mod.lessonCount, 0);
  const instructorAvatar = safeHttpUrl(course.instructorAvatarUrl ?? null);
  const instructorName = course.instructorName?.trim() || 'DevOpsMentor Team';
  const hasLongDescription = Boolean(course.description && course.description.length > 320);

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-6 pb-14">
      <section aria-label={course.title} className="course-hero">
        <span className="course-hero__layer course-hero__layer--one" aria-hidden="true" />
        <span className="course-hero__layer course-hero__layer--two" aria-hidden="true" />

        <div className="relative z-1 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Link
                to={ROUTES.LEARN}
                className="state-layer hit-area press-squish -mx-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-mono text-xs font-medium text-pearl-200 hover:text-pearl-100 focus-visible:outline-none focus-visible:[box-shadow:var(--focus-ring)]"
              >
                <Icon name="arrow-left" size={14} />
                <span>All courses</span>
              </Link>
              <IconButton
                icon="flag"
                label="Report course"
                size="sm"
                selected={reportOpen}
                onClick={() => setReportOpen(true)}
              />
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-pearl-100 sm:text-3xl">
              {course.title}
            </h1>

            {/* min-h reserves the Start / Resume button while the resume target is still resolving. */}
            <div
              className={cn(
                'flex flex-wrap items-center gap-2.5 pt-1',
                access.canAccess && 'min-h-[2.75rem]',
              )}
            >
              {access.canAccess && startTarget ? (
                <Link
                  to={startTarget}
                  className="learn-hero__cta state-layer hit-area press-squish"
                >
                  <Icon name="play" size={16} />
                  <span>{started ? 'Resume learning' : 'Start course'}</span>
                </Link>
              ) : null}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-1 font-mono text-xs tabular-nums text-pearl-200">
                {course.difficultyName ? <span>{course.difficultyName}</span> : null}
                {hours ? (
                  <span className="inline-flex items-center gap-1">
                    <Icon name="clock" size={13} />
                    {hours}
                  </span>
                ) : null}
                <span>{pluralize(modules.length, 'module', 'modules')}</span>
                <span>{pluralize(totalItems, 'item', 'items')}</span>
              </div>
            </div>

            {courseProgress.data ? (
              <div className="max-w-md space-y-1.5 pt-1">
                <div className="flex items-center justify-between font-mono text-xs tabular-nums text-pearl-200">
                  <span>Course progress</span>
                  <span>{courseProgress.data.progressPercentage}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink">
                  <div
                    className="h-full rounded-full bg-pearl-100 [transition:width_var(--motion-page)]"
                    style={{
                      width: `${Math.min(100, Math.max(0, courseProgress.data.progressPercentage))}%`,
                    }}
                  />
                </div>
              </div>
            ) : access.canAccess && courseProgress.isPending ? (
              // Same height as the loaded progress block: the hero must not grow when it arrives.
              <div className="h-[2.0625rem] max-w-md" aria-hidden="true" />
            ) : null}
          </div>

          <DevOpsDomainArt
            slug={course.slug}
            title={course.title}
            categoryName={course.categoryName}
            variant="hero"
            className="hidden md:flex"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="min-w-0 space-y-6 lg:col-span-8">
          {!access.canAccess ? (
            <AccessDeniedState reason={access.reason} onBack={() => navigate(ROUTES.LEARN)} />
          ) : null}

          {objectives.length > 0 ? (
            <section
              aria-labelledby="course-objectives"
              className="rounded-xl border border-paper-line bg-pearl-100 p-6 shadow-xs space-y-4"
            >
              <div className="flex items-center gap-2">
                <Icon name="flag" size={18} className="shrink-0 text-ink" />
                <h2
                  id="course-objectives"
                  className="text-lg font-bold tracking-tight text-card-foreground"
                >
                  What you&apos;ll learn
                </h2>
              </div>
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {objectives.map((entry, index) => (
                  <li key={index} className="flex items-start gap-2.5 text-sm text-card-foreground">
                    <Icon
                      name="check-circle"
                      size={16}
                      className="mt-0.5 shrink-0 text-check-success"
                    />
                    <span>{entry}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {course.description ? (
            <section aria-labelledby="course-description" className="space-y-2.5">
              <h2
                id="course-description"
                className="text-lg font-bold tracking-tight text-card-foreground"
              >
                Description
              </h2>
              <div
                className={cn(
                  'relative text-sm leading-relaxed text-muted',
                  hasLongDescription && !descriptionExpanded && 'line-clamp-4',
                )}
              >
                <div className="max-w-[75ch]">
                  <Markdown variant="compact">{course.description}</Markdown>
                </div>
              </div>
              {hasLongDescription ? (
                <button
                  type="button"
                  onClick={() => setDescriptionExpanded((value) => !value)}
                  aria-expanded={descriptionExpanded}
                  className="state-layer hit-area press-squish -mx-2 inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-sm font-semibold text-ink focus-visible:outline-none focus-visible:[box-shadow:var(--focus-ring)]"
                >
                  <span>{descriptionExpanded ? 'Show less' : 'Read more'}</span>
                  <Icon name="chevron-down" size={15} disclosure />
                </button>
              ) : null}
            </section>
          ) : null}

          <section aria-labelledby="course-modules" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2
                id="course-modules"
                className="text-lg font-bold tracking-tight text-card-foreground"
              >
                Course syllabus
              </h2>
              <span className="font-mono text-xs text-muted">
                {formatNumber(modules.length)} {modules.length === 1 ? 'module' : 'modules'}
              </span>
            </div>

            {modules.length === 0 ? (
              <EmptyState icon="module" title="Nothing published yet" />
            ) : (
              <div className="enter-stagger flex flex-col gap-4">
                {modules.map((module, index) => (
                  <ModuleSyllabusCard
                    key={module.moduleId}
                    index={index}
                    module={module}
                    progress={progressByModule.get(module.moduleId)}
                    locked={!access.canAccess}
                    defaultOpen={resumeModule?.moduleId === module.moduleId}
                  />
                ))}
              </div>
            )}
          </section>

          <ReviewSection targetType="course" targetId={course.courseId} />
          <CommentThread targetType="course" targetId={course.courseId} />
        </div>

        <aside className="min-w-0 space-y-5 lg:sticky lg:top-20 lg:col-span-4">
          <CourseResourcesPanel courseId={courseId} canAccess={access.canAccess} />

          <section
            aria-labelledby="course-instructor-heading"
            className="rounded-lg border border-paper-line bg-pearl-100 p-5 shadow-xs space-y-3"
          >
            <div className="flex items-center gap-2">
              <Icon name="person" size={18} className="shrink-0 text-ink" />
              <h2
                id="course-instructor-heading"
                className="text-base font-bold tracking-tight text-card-foreground"
              >
                Instructor
              </h2>
            </div>

            <div className="flex items-center gap-3">
              {instructorAvatar ? (
                <img
                  src={instructorAvatar}
                  alt={instructorName}
                  width={44}
                  height={44}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="size-11 shrink-0 rounded-full border border-paper-line object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-11 shrink-0 items-center justify-center rounded-full bg-paper-dim font-mono text-sm font-bold text-ink"
                >
                  {getInitials(instructorName, 'DM')}
                </span>
              )}
              <div className="min-w-0">
                <Truncate as="p" className="text-sm font-bold text-card-foreground">
                  {formatDisplayName(instructorName)}
                </Truncate>
                {course.categoryName ? (
                  <Truncate as="p" className="text-xs text-muted">
                    {course.categoryName}
                  </Truncate>
                ) : null}
              </div>
            </div>

            {course.instructorBio ? (
              <p className="text-sm leading-relaxed text-muted">{course.instructorBio}</p>
            ) : null}
          </section>

          {prerequisites.length > 0 ? (
            <section
              aria-labelledby="course-prerequisites"
              className="rounded-lg border border-paper-line bg-pearl-100 p-5 shadow-xs space-y-3"
            >
              <div className="flex items-center gap-2">
                <Icon name="award" size={18} className="shrink-0 text-ink" />
                <h2
                  id="course-prerequisites"
                  className="text-base font-bold tracking-tight text-card-foreground"
                >
                  Prerequisites
                </h2>
              </div>
              <ul className="flex flex-col gap-2">
                {prerequisites.map((entry, index) => (
                  <li key={index} className="flex items-start gap-2.5 text-sm text-card-foreground">
                    <Icon name="subitem" size={16} className="mt-0.5 shrink-0 text-muted" />
                    <span>{entry}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="course"
        targetId={course.courseId}
      />
    </div>
  );
}

export default LearnCoursePage;
