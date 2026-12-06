import { memo } from 'react';
import { Button } from '@/shared/components';
import { safeHttpUrl } from '@/shared/utils';

export interface BrowserFrameProps {
  /** Service URL from the lab environment (`services[].url`). Rendered only when it is an absolute http(s) URL. */
  url: string;
  /** Accessible name of the embedded service (its label). */
  label: string;
}

/**
 * Embedded web service of the lab environment (e.g. a Jenkins or Grafana UI), shown in its own
 * Browser tab. Uses the same sandbox and permission attributes as the terminal frame.
 */
export const BrowserFrame = memo(function BrowserFrame({ url, label }: BrowserFrameProps) {
  const src = safeHttpUrl(url);

  if (!src) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center bg-ink-deep p-6 text-center font-mono text-sm text-pearl-100">
        This service has no valid address.
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-pearl-100">
      <div className="absolute right-3 top-3 z-20">
        <Button variant="secondary" size="sm" iconName="external-link" href={src} external>
          Open in new tab
        </Button>
      </div>
      <iframe
        title={`${label} (lab service)`}
        src={src}
        allow="clipboard-read; clipboard-write"
        sandbox="allow-scripts allow-same-origin allow-forms"
        className="h-full min-h-0 w-full flex-1 border-0 bg-pearl-100"
      />
    </div>
  );
});

export default BrowserFrame;
