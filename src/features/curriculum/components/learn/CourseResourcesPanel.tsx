import { useMemo, type ReactNode } from 'react';
import { Button, ErrorState, Icon, Skeleton } from '@/shared/components';
import type { CourseLearnerResourceDto } from '../../types';
import { useLearnCourseResources } from '../../hooks/useCurriculum';

interface CourseResourcesPanelProps {
  courseId: number;
  canAccess: boolean;
}

/** Subtitle text that just repeats the title adds nothing, so it is dropped. */
function distinctSubtitle(title: string, subtitle: string | null | undefined): string | null {
  const text = subtitle?.trim();
  if (!text) return null;
  return text.toLowerCase() === title.trim().toLowerCase() ? null : text;
}

function ResourceRow({
  resource,
  subtitle,
  icon,
}: {
  resource: CourseLearnerResourceDto;
  subtitle: string | null;
  icon: 'slides' | 'video' | 'file';
}) {
  return (
    <div className="course-resource-row">
      <div className="course-resource-row__text flex items-center gap-2.5">
        <Icon name={icon} size={18} className="shrink-0 text-ink" />
        <div className="min-w-0">
          <p
            className="break-words text-sm font-semibold text-card-foreground"
            title={resource.title}
          >
            {resource.title}
          </p>
          {subtitle ? (
            <p className="break-all font-mono text-xs text-muted" title={subtitle}>
              {subtitle}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="ghost" size="sm" iconName="external-link" href={resource.url} external>
          Open<span className="sr-only"> {resource.title} (opens in a new tab)</span>
        </Button>
        <Button
          variant="ghost"
          size="sm"
          iconName="download"
          href={resource.downloadUrl}
          download={resource.fileName}
        >
          Download<span className="sr-only"> {resource.title}</span>
        </Button>
      </div>
    </div>
  );
}

function ResourceGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="m-0 text-xs font-semibold uppercase tracking-wide text-muted">{label}</h3>
      <div className="flex flex-col gap-2.5">{children}</div>
    </div>
  );
}

/**
 * Sticky right-column Resources panel for LearnCoursePage. Each file is listed once: the course
 * deck, module decks (with their module title), videos and attachments. Opened via presigned URLs.
 */
export function CourseResourcesPanel({ courseId, canAccess }: CourseResourcesPanelProps) {
  const resourcesQuery = useLearnCourseResources(courseId, canAccess);
  const resources = useMemo(() => resourcesQuery.data?.resources ?? [], [resourcesQuery.data]);

  const courseDeck = resources.filter((item) => item.role === 'deck' && item.scope === 'course');
  const moduleDecks = resources.filter((item) => item.role === 'deck' && item.scope === 'module');
  const videos = resources.filter((item) => item.role === 'video');
  const attachments = resources.filter((item) => item.role === 'attachment');
  const hasAnyResource = resources.length > 0;

  return (
    <section
      aria-labelledby="course-resources-heading"
      className="rounded-lg border border-paper-line bg-pearl-100 p-5 shadow-xs space-y-4"
    >
      <div className="flex items-center gap-2">
        <Icon name="slides" size={18} className="shrink-0 text-ink" />
        <h2
          id="course-resources-heading"
          className="text-base font-bold tracking-tight text-card-foreground"
        >
          Resources
        </h2>
      </div>

      {!canAccess ? (
        <p className="text-sm text-muted">
          Gain access to this course to view slides, videos, and resource downloads.
        </p>
      ) : resourcesQuery.isPending ? (
        <div className="flex flex-col gap-2.5" aria-hidden="true">
          <Skeleton className="h-4 w-24 rounded-sm" />
          <Skeleton className="h-[6.75rem] w-full rounded-md" />
          <Skeleton className="h-[6.75rem] w-full rounded-md" />
          <Skeleton className="h-[6.75rem] w-full rounded-md" />
        </div>
      ) : resourcesQuery.isError ? (
        <ErrorState
          compact
          error={resourcesQuery.error}
          onRetry={() => void resourcesQuery.refetch()}
        />
      ) : !hasAnyResource ? (
        <p className="text-sm text-muted">No resources are attached to this course yet.</p>
      ) : (
        <div className="enter-stagger flex flex-col gap-5">
          {courseDeck.length > 0 ? (
            <ResourceGroup label="Course deck">
              {courseDeck.map((item) => (
                <ResourceRow
                  key={`deck-${item.fileId}`}
                  resource={item}
                  subtitle={distinctSubtitle(item.title, item.fileName)}
                  icon="slides"
                />
              ))}
            </ResourceGroup>
          ) : null}

          {moduleDecks.length > 0 ? (
            <ResourceGroup label="Module decks">
              {moduleDecks.map((item) => (
                <ResourceRow
                  key={`module-deck-${item.moduleId ?? 0}-${item.fileId}`}
                  resource={item}
                  subtitle={distinctSubtitle(item.title, item.moduleTitle)}
                  icon="slides"
                />
              ))}
            </ResourceGroup>
          ) : null}

          {videos.length > 0 ? (
            <ResourceGroup label="Videos">
              {videos.map((item) => (
                <ResourceRow
                  key={`video-${item.fileId}`}
                  resource={item}
                  subtitle={distinctSubtitle(item.title, item.moduleTitle ?? item.fileName)}
                  icon="video"
                />
              ))}
            </ResourceGroup>
          ) : null}

          {attachments.length > 0 ? (
            <ResourceGroup label="Attachments">
              {attachments.map((item) => (
                <ResourceRow
                  key={`attachment-${item.fileId}`}
                  resource={item}
                  subtitle={distinctSubtitle(item.title, item.fileName)}
                  icon="file"
                />
              ))}
            </ResourceGroup>
          ) : null}
        </div>
      )}
    </section>
  );
}
