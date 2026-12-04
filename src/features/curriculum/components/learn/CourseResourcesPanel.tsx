import { useState } from 'react';
import { Link, generatePath } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { Button, ErrorState, Icon, IconButton, Markdown, Skeleton } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import { QUERY_KEYS, ROUTES } from '@/shared/constants';
import { labsService } from '@/features/labs/services/labsService';
import type { CourseWalkthroughResourceDto } from '../../types';
import { useLearnCourseResources } from '../../hooks/useCurriculum';

interface CourseResourcesPanelProps {
  courseId: number;
  canAccess: boolean;
}

function triggerBlobDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

/** Subtitle text that just repeats the title adds nothing, so it is dropped. */
function distinctSubtitle(title: string, subtitle: string | null | undefined): string | null {
  const text = subtitle?.trim();
  if (!text) return null;
  return text.toLowerCase() === title.trim().toLowerCase() ? null : text;
}

function WalkthroughPreviewModal({
  walkthrough,
  onClose,
}: {
  walkthrough: CourseWalkthroughResourceDto | null;
  onClose: () => void;
}) {
  const query = useQuery({
    queryKey: QUERY_KEYS.labs.walkthrough(walkthrough?.labId ?? 0),
    queryFn: () => labsService.getWalkthrough(walkthrough!.labId),
    enabled: walkthrough !== null,
    retry: false,
  });

  if (walkthrough === null || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div className="overlay-root">
      <div className="ai-mentor-modal-backdrop" data-state="open" onClick={onClose}>
        <section
          className="ai-mentor-modal"
          data-state="open"
          role="dialog"
          aria-modal="true"
          aria-label={`${walkthrough.title} walkthrough`}
          onClick={(event) => event.stopPropagation()}
        >
          <header className="ai-mentor-modal__header">
            <div className="flex min-w-0 items-center gap-2.5">
              <Icon name="walkthrough" size={18} className="shrink-0 text-ink" />
              <h2 className="truncate text-base font-bold text-ink">
                {walkthrough.title} Walkthrough
              </h2>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {query.data?.markdown ? (
                <Button
                  variant="secondary"
                  size="sm"
                  iconName="download"
                  onClick={() =>
                    triggerBlobDownload(`${walkthrough.slug}-walkthrough.md`, query.data!.markdown)
                  }
                >
                  Download
                </Button>
              ) : null}
              <IconButton
                icon="x"
                label="Close walkthrough"
                size="sm"
                showTooltip={false}
                onClick={onClose}
              />
            </div>
          </header>

          <div className="ai-mentor-modal__thread">
            {query.isPending ? (
              <div className="space-y-3 py-4">
                <Skeleton className="h-5 w-48 rounded-xs" />
                <Skeleton className="h-4 w-full rounded-xs" />
                <Skeleton className="h-4 w-5/6 rounded-xs" />
                <Skeleton className="h-4 w-4/5 rounded-xs" />
              </div>
            ) : query.isError ? (
              <ErrorState error={query.error} onRetry={() => void query.refetch()} />
            ) : (
              <Markdown variant="compact">{query.data?.markdown ?? ''}</Markdown>
            )}
          </div>
        </section>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Sticky right-column Resources panel for LearnCoursePage: Cloudflare R2 slide
 * deck, downloadable R2 resource files, and lab walkthroughs.
 */
export function CourseResourcesPanel({ courseId, canAccess }: CourseResourcesPanelProps) {
  const resourcesQuery = useLearnCourseResources(courseId, canAccess);
  const [activeWalkthrough, setActiveWalkthrough] = useState<CourseWalkthroughResourceDto | null>(
    null,
  );
  const [downloadingLabId, setDownloadingLabId] = useState<number | null>(null);

  const handleDownloadWalkthrough = async (item: CourseWalkthroughResourceDto) => {
    setDownloadingLabId(item.labId);
    try {
      const result = await labsService.getWalkthrough(item.labId);
      triggerBlobDownload(`${item.slug}-walkthrough.md`, result.markdown);
    } finally {
      setDownloadingLabId((current) => (current === item.labId ? null : current));
    }
  };

  const slides = resourcesQuery.data?.slides ?? null;
  const files = resourcesQuery.data?.files ?? [];
  const walkthroughs = resourcesQuery.data?.walkthroughs ?? [];
  const hasAnyResource = Boolean(slides) || files.length > 0 || walkthroughs.length > 0;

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
          Gain access to this course to view slides, resource downloads, and lab walkthroughs.
        </p>
      ) : resourcesQuery.isPending ? (
        <div className="space-y-2.5" aria-hidden="true">
          <Skeleton className="h-12 w-full rounded-md" />
          <Skeleton className="h-12 w-full rounded-md" />
        </div>
      ) : resourcesQuery.isError ? (
        <ErrorState
          compact
          error={resourcesQuery.error}
          onRetry={() => void resourcesQuery.refetch()}
        />
      ) : !hasAnyResource ? (
        <p className="text-sm text-muted">
          No downloadable slides or walkthroughs are attached to this course yet.
        </p>
      ) : (
        <div className="enter-stagger flex flex-col gap-2.5">
          {slides ? (
            <div className="course-resource-row">
              <div className="flex min-w-0 items-center gap-2.5">
                <Icon name="slides" size={18} className="shrink-0 text-ink" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-card-foreground">
                    {slides.title}
                  </p>
                  {distinctSubtitle(slides.title, slides.fileName) ? (
                    <p className="truncate font-mono text-xs text-muted">{slides.fileName}</p>
                  ) : null}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  iconName="external-link"
                  href={slides.url}
                  external
                >
                  Open<span className="sr-only"> {slides.title} (opens in a new tab)</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  iconName="download"
                  href={slides.downloadUrl}
                  download={slides.fileName}
                >
                  Download<span className="sr-only"> {slides.title}</span>
                </Button>
              </div>
            </div>
          ) : null}

          {files.map((file) => (
            <div key={file.id} className="course-resource-row">
              <div className="flex min-w-0 items-center gap-2.5">
                <Icon
                  name={file.kind === 'slides' ? 'slides' : 'file'}
                  size={18}
                  className="shrink-0 text-ink"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-card-foreground">
                    {file.title}
                  </p>
                  {distinctSubtitle(file.title, file.fileName) ? (
                    <p className="truncate font-mono text-xs text-muted">{file.fileName}</p>
                  ) : null}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button variant="ghost" size="sm" iconName="external-link" href={file.url} external>
                  Open<span className="sr-only"> {file.title} (opens in a new tab)</span>
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  iconName="download"
                  href={file.downloadUrl}
                  download={file.fileName}
                >
                  Download<span className="sr-only"> {file.title}</span>
                </Button>
              </div>
            </div>
          ))}

          {walkthroughs.map((item) => (
            <div key={item.labId} className="course-resource-row">
              <div className="flex min-w-0 items-center gap-2.5">
                <Icon name="walkthrough" size={18} className="shrink-0 text-ink" />
                <div className="min-w-0">
                  <Link
                    to={generatePath(ROUTES.LEARN_LAB, { labId: String(item.labId) })}
                    className="state-layer block truncate rounded-xs text-sm font-semibold text-card-foreground hover:underline focus-visible:outline-none focus-visible:[box-shadow:var(--focus-ring)]"
                  >
                    {item.title}
                  </Link>
                  {distinctSubtitle(item.title, item.moduleTitle) ? (
                    <p className="truncate text-xs text-muted">{item.moduleTitle}</p>
                  ) : null}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <IconButton
                  icon="visibility"
                  label={`View walkthrough for ${item.title}`}
                  size="sm"
                  showTooltip={false}
                  selected={activeWalkthrough?.labId === item.labId}
                  onClick={() => setActiveWalkthrough(item)}
                />
                <IconButton
                  icon="download"
                  label={`Download walkthrough for ${item.title}`}
                  size="sm"
                  showTooltip={false}
                  isLoading={downloadingLabId === item.labId}
                  disabled={downloadingLabId === item.labId}
                  onClick={() => void handleDownloadWalkthrough(item)}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <WalkthroughPreviewModal
        walkthrough={activeWalkthrough}
        onClose={() => setActiveWalkthrough(null)}
      />
    </section>
  );
}
