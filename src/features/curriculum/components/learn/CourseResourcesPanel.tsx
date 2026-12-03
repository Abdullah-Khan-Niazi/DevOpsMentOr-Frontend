import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Button, ErrorState, Icon, IconButton, Markdown, Skeleton } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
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
        <div className="flex flex-col gap-2.5">
          {slides ? (
            <div className="course-resource-row">
              <div className="flex min-w-0 items-center gap-2.5">
                <Icon name="slides" size={18} className="shrink-0 text-ink" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-card-foreground">
                    {slides.title}
                  </p>
                  <p className="truncate font-mono text-xs text-muted">{slides.fileName}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <a
                  href={slides.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-pearl-300 hover:text-ink"
                  aria-label="Open course slides in new tab"
                  title="View slides"
                >
                  <Icon name="external-link" size={16} />
                </a>
                <a
                  href={slides.downloadUrl}
                  download={slides.fileName}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-pearl-300 hover:text-ink"
                  aria-label="Download course slides"
                  title="Download slides"
                >
                  <Icon name="download" size={16} />
                </a>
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
                  <p className="truncate font-mono text-xs text-muted">{file.fileName}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <a
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-pearl-300 hover:text-ink"
                  aria-label={`Open ${file.title}`}
                  title="Open file"
                >
                  <Icon name="external-link" size={16} />
                </a>
                <a
                  href={file.downloadUrl}
                  download={file.fileName}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-pearl-300 hover:text-ink"
                  aria-label={`Download ${file.title}`}
                  title="Download file"
                >
                  <Icon name="download" size={16} />
                </a>
              </div>
            </div>
          ))}

          {walkthroughs.map((item) => (
            <div key={item.labId} className="course-resource-row">
              <div className="flex min-w-0 items-center gap-2.5">
                <Icon name="walkthrough" size={18} className="shrink-0 text-ink" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-card-foreground">
                    {item.title}
                  </p>
                  <p className="truncate text-xs text-muted">{item.moduleTitle}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <IconButton
                  icon="visibility"
                  label={`View walkthrough for ${item.title}`}
                  size="sm"
                  showTooltip={false}
                  onClick={() => setActiveWalkthrough(item)}
                />
                <IconButton
                  icon={downloadingLabId === item.labId ? 'hourglass' : 'download'}
                  label={`Download walkthrough for ${item.title}`}
                  size="sm"
                  showTooltip={false}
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
