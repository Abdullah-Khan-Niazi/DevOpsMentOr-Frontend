import { Link } from 'react-router-dom';
import { Icon, ProgressBar } from '@/shared/components';
import { formatDuration, pluralize, safeHttpUrl } from '@/shared/utils';
import type { LearnerCourseDto } from '@/features/curriculum/types';
import type { CourseProgressDto } from '@/features/progress/types';
import { DevOpsDomainArt } from './DevOpsDomainArt';

interface CourseCardProps {
  course: LearnerCourseDto;
  /** Present once the learner has started the course. */
  progress?: CourseProgressDto | null;
  to: string;
}

function initialsOf(name: string | null): string {
  if (!name) return 'DM';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * DataCamp-inspired Paper & Ink course card: title first (zero eyebrows),
 * difficulty & duration, concise description, progress, and small author avatar.
 */
export function CourseCard({ course, progress, to }: CourseCardProps) {
  const authorAvatar = safeHttpUrl(course.instructorAvatarUrl ?? null);
  const authorName = course.instructorName?.trim() || 'DevOpsMentor';
  const duration = formatDuration({ hours: course.estimatedHours });

  return (
    <Link
      to={to}
      className="block h-full rounded-lg focus-visible:outline-none focus-visible:[box-shadow:var(--focus-ring)]"
    >
      <article className="learn-course-card state-layer">
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <h3 className="line-clamp-2 text-lg font-bold leading-snug tracking-tight text-card-foreground">
              {course.title}
            </h3>
            <DevOpsDomainArt
              slug={course.slug}
              title={course.title}
              categoryName={course.categoryName}
              variant="kpi"
            />
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted">
            {course.difficultyName ? <span>{course.difficultyName}</span> : null}
            {duration ? (
              <span className="inline-flex items-center gap-1">
                <Icon name="clock" size={13} />
                {duration}
              </span>
            ) : null}
            <span>{pluralize(course.moduleCount, 'module', 'modules')}</span>
            <span>{pluralize(course.itemCount, 'item', 'items')}</span>
          </div>

          {course.description ? (
            <p className="line-clamp-3 text-sm leading-relaxed text-muted">{course.description}</p>
          ) : null}
        </div>

        <div className="mt-auto space-y-3 pt-1">
          {progress && progress.progressPercentage > 0 ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-xs tabular-nums text-muted">
                <span>{progress.isCompleted ? 'Completed' : 'In progress'}</span>
                <span>{Math.round(progress.progressPercentage)}%</span>
              </div>
              <ProgressBar
                value={progress.progressPercentage}
                label={`${course.title} progress`}
                size="sm"
              />
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {authorAvatar ? (
                <img
                  src={authorAvatar}
                  alt={authorName}
                  width={28}
                  height={28}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="size-7 shrink-0 rounded-full border border-paper-line object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex size-7 shrink-0 items-center justify-center rounded-full bg-paper-dim font-mono text-micro font-bold text-ink"
                >
                  {initialsOf(authorName)}
                </span>
              )}
              <span className="truncate text-xs font-medium text-card-foreground">
                {authorName}
              </span>
            </div>

            {progress?.isCompleted ? (
              <Icon
                name="check-circle"
                filled
                size={18}
                title="Course completed"
                className="shrink-0 text-check-success"
              />
            ) : (
              <Icon name="arrow-right" size={16} className="shrink-0 text-muted" />
            )}
          </div>
        </div>
      </article>
    </Link>
  );
}
