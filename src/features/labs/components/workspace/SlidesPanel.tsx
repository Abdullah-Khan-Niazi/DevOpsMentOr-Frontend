import { useEffect, useState } from 'react';
import { Button, EmptyState, ErrorState } from '@/shared/components';
import { ERROR_CODES } from '@/shared/constants/errorCodes';
import { hasCode } from '@/shared/services/apiError';
import { safeHttpUrl } from '@/shared/utils';
import { StagedLoader } from './StagedLoader';

const SLIDES_STAGES = ['Fetching slides', 'Opening the deck', 'Almost ready'] as const;

/** A deck that has not finished loading after this long is treated as stuck. */
const SLIDES_LOAD_TIMEOUT_MS = 15_000;

export interface SlidesPanelProps {
  /** Presigned deck URL from `GET /labs/:labId/slides`; null until loaded. */
  url: string | null;
  /** True while the Slides tab is showing; a new URL is only adopted while it is hidden. */
  active: boolean;
  loading: boolean;
  /** Query error; `SLIDES_NOT_FOUND` renders the empty state, anything else the error state. */
  error: unknown | null;
  onRetry: () => void;
}

function SlidesLoading() {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-pearl-100" aria-busy="true">
      <StagedLoader tone="light" stages={SLIDES_STAGES} />
    </div>
  );
}

/**
 * Course slide deck for the lab workspace, rendered from a presigned PDF URL. The iframe `src`
 * is frozen while the deck is open so the reader's page is never lost; a different URL is only
 * adopted when the tab is hidden (reopened later) or the PDF failed to load.
 */
export function SlidesPanel({ url, active: _active, loading, error, onRetry }: SlidesPanelProps) {
  const safeUrl = safeHttpUrl(url);
  const [frameUrl, setFrameUrl] = useState<string | null>(null);
  const [frameFailed, setFrameFailed] = useState(false);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [timedOutUrl, setTimedOutUrl] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Freeze the iframe URL once loaded so switching away and back never resets the reader's page.
  if (safeUrl && safeUrl !== frameUrl && (frameUrl === null || frameFailed)) {
    setFrameUrl(safeUrl);
    setFrameFailed(false);
  }

  const pending = frameUrl !== null && loadedUrl !== frameUrl;
  const timedOut = pending && timedOutUrl === frameUrl;

  useEffect(() => {
    if (!pending || !frameUrl) return undefined;
    const timer = window.setTimeout(() => setTimedOutUrl(frameUrl), SLIDES_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [pending, frameUrl, attempt]);

  if (hasCode(error, ERROR_CODES.SLIDES_NOT_FOUND)) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <EmptyState icon="slides" title="No slides for this course" />
      </div>
    );
  }

  if (error !== null && error !== undefined && !frameUrl) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <ErrorState error={error} title="Slides unavailable" onRetry={onRetry} />
      </div>
    );
  }

  if (loading && !frameUrl) return <SlidesLoading />;

  if (!frameUrl) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <ErrorState title="Slides unavailable" onRetry={onRetry} />
      </div>
    );
  }

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col bg-pearl-100"
      aria-busy={pending && !timedOut ? 'true' : undefined}
    >
      {!timedOut ? (
        <div className="absolute right-3 top-3 z-20">
          <Button variant="secondary" size="sm" iconName="external-link" href={frameUrl} external>
            Open in new tab
          </Button>
        </div>
      ) : null}
      {pending && !timedOut ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-pearl-100">
          <StagedLoader tone="light" stages={SLIDES_STAGES} />
        </div>
      ) : null}
      {timedOut ? (
        <div
          role="alert"
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-pearl-100 p-6 text-center"
        >
          <p className="m-0 max-w-md text-sm text-card-foreground">
            The slides did not finish loading in this view.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              iconName="refresh"
              onClick={() => {
                setTimedOutUrl(null);
                setAttempt((count) => count + 1);
              }}
            >
              Reload slides
            </Button>
            <Button variant="ghost" size="sm" iconName="external-link" href={frameUrl} external>
              Open in new tab
            </Button>
          </div>
        </div>
      ) : null}
      <iframe
        key={attempt}
        src={frameUrl}
        title="Course slides"
        onLoad={() => setLoadedUrl(frameUrl)}
        onError={() => {
          setFrameFailed(true);
          onRetry();
        }}
        referrerPolicy="no-referrer"
        className="h-full min-h-0 w-full flex-1 border-0"
      />
    </div>
  );
}

export default SlidesPanel;
