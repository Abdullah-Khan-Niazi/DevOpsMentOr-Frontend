import type { CourseProgressDto } from '../types';
import { Truncate } from '@/shared/components';
import { ProgressBar } from '@/shared/components/ProgressBar';

interface CourseProgressCardProps {
  course: CourseProgressDto | null;
  isLoading: boolean;
}

/**
 * SCR-F5-01 widget: course-level completion ring + counts, as a flat section (no card).
 * The ring is a real SVG arc driven by the percentage (stroke-dashoffset), and the same value is
 * repeated via aria-valuenow on the bar. With no course or no lessons it shows an empty state
 * instead of "0 of 0 lessons".
 */
export function CourseProgressCard({ course, isLoading }: CourseProgressCardProps) {
  if (isLoading) {
    return (
      <div className="space-y-3">
        <div className="h-4 w-1/2 rounded-sm bg-border" />
        <div className="mx-auto h-20 w-20 rounded-full bg-border" />
        <div className="h-2 w-full rounded-sm bg-border" />
      </div>
    );
  }

  if (!course || course.totalLessons === 0) {
    return (
      <section>
        <h2 className="text-sm font-semibold text-card-foreground">Course progress</h2>
        <p className="mt-2 text-sm text-muted">
          No course assigned yet. Progress appears once a course with lessons is assigned to this
          cohort.
        </p>
      </section>
    );
  }

  const percentage = course.progressPercentage;
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - percentage / 100);

  return (
    <section>
      <h2 className="text-sm font-semibold text-card-foreground">Course progress</h2>
      <div className="mt-4 flex items-center gap-4">
        <div className="relative h-20 w-20 shrink-0">
          <svg viewBox="0 0 88 88" className="h-20 w-20 -rotate-90" aria-hidden="true">
            <circle
              cx="44"
              cy="44"
              r={radius}
              fill="none"
              strokeWidth="6"
              className="stroke-border"
            />
            <circle
              cx="44"
              cy="44"
              r={radius}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              className="stroke-brand-600 transition-[stroke-dashoffset] duration-(--duration-slow)"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-xl font-semibold text-card-foreground">
            {percentage}%
          </span>
        </div>
        <div className="min-w-0 grow">
          <Truncate as="p" className="text-sm font-medium text-card-foreground">
            {course.courseTitle}
          </Truncate>
          <p className="mt-1 text-xs text-muted-foreground">
            {course.completedLessonCount} of {course.totalLessons} lessons completed
          </p>
          <div className="mt-3">
            <ProgressBar value={percentage} label="Course progress" size="sm" />
          </div>
        </div>
      </div>
    </section>
  );
}

export default CourseProgressCard;
