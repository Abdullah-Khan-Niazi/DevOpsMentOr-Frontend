import { useMemo } from 'react';
import { useLearnCourseModules, useLearnCourses } from '@/features/curriculum/hooks';

const LAB_SLUG_PATTERN = /^(c\d+)-(m\d+)(?:-|$)/i;

export interface LabCurriculumLocation {
  courseId: number | null;
  moduleId: number | null;
}

/**
 * Where a lab sits in the curriculum when the page was opened without `?itemId=` (a pasted or
 * bookmarked lab URL), so the outline and prev/next navigation show the lab's own course instead of
 * a default one. Lab slugs start with the positional course and module slugs (`c09-m01-...`).
 * Disabled (and always empty) when the page already knows its item.
 */
export function useLabCurriculumLocation(
  labSlug: string | null | undefined,
  enabled: boolean,
): LabCurriculumLocation {
  const match = enabled && labSlug ? LAB_SLUG_PATTERN.exec(labSlug) : null;
  const courseSlug = match?.[1]?.toLowerCase() ?? null;
  const moduleSlug = match ? `${match[1]}${match[2]}`.toLowerCase() : null;

  const courses = useLearnCourses(courseSlug !== null);
  const courseId = useMemo(
    () =>
      courses.data?.find((course) => course.slug.toLowerCase() === courseSlug)?.courseId ?? null,
    [courses.data, courseSlug],
  );
  const modules = useLearnCourseModules(courseId, courseId !== null);
  const moduleId = useMemo(
    () => modules.data?.find((mod) => mod.slug?.toLowerCase() === moduleSlug)?.moduleId ?? null,
    [modules.data, moduleSlug],
  );

  return { courseId, moduleId };
}
