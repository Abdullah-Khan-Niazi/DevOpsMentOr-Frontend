import { memo, useEffect, useMemo, useState } from 'react';
import { Button, IconButton } from '@/shared/components';
import { safeHttpUrl } from '@/shared/utils';
import { SERVICE_READY_POLL_MS, useServiceReady } from '../../hooks/useServiceReady';
import { StagedLoader } from './StagedLoader';

function waitStages(label: string): readonly string[] {
  return [`Starting ${label}…`, 'Waiting for the service port', 'Almost ready'];
}

function loadStages(label: string): readonly string[] {
  return [`Starting ${label}…`, `Waiting for ${label} to answer`, 'Almost ready'];
}

/** A page that has not answered after this long gets a reload action next to the loader. */
const FRAME_LOAD_SLOW_MS = 45_000;

/** After this long without the port listening the frame stops probing and offers a manual retry. */
const PROBE_GIVE_UP_MS = 90_000;

export interface BrowserFrameProps {
  /** Lab instance the service runs in; the readiness probe is asked about this instance. */
  instanceId: number;
  /** Container port of the service (`services[].port`). */
  port: number;
  /** Service URL from the lab environment (`services[].url`). Rendered only when it is an absolute http(s) URL. */
  url: string;
  /** Accessible name of the embedded service (its label). */
  label: string;
  /** Changing this value restarts the readiness check and reloads the service. */
  reloadKey?: number;
}

/**
 * Embedded web service of the lab environment (e.g. a Jenkins or Grafana UI), shown in its own
 * tab. Uses the same sandbox and permission attributes as the terminal frame. The iframe is mounted
 * only once the server confirms the port accepts connections (a browser cannot tell a 502 from a
 * live page through `no-cors`): until then a waiting state polls every few seconds and, after
 * 90 seconds, offers a retry.
 */
export const BrowserFrame = memo(function BrowserFrame({
  instanceId,
  port,
  url,
  label,
  reloadKey = 0,
}: BrowserFrameProps) {
  const src = safeHttpUrl(url);
  const [attempt, setAttempt] = useState(0);
  const runKey = `${reloadKey}|${attempt}|${src ?? ''}`;
  const [gaveUpKey, setGaveUpKey] = useState<string | null>(null);
  const gaveUp = gaveUpKey === runKey;
  const { ready, refetch } = useServiceReady(instanceId, port, {
    enabled: src !== null,
    pollMs: gaveUp ? false : SERVICE_READY_POLL_MS,
  });

  useEffect(() => {
    if (!src || ready) return undefined;
    const timer = window.setTimeout(() => setGaveUpKey(runKey), PROBE_GIVE_UP_MS);
    return () => window.clearTimeout(timer);
  }, [src, ready, runKey]);

  // The service port can accept connections well before the app answers (Jenkins takes 10-20 s):
  // the frame is covered by a loader until the page signals `load`, never left blank.
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [slowKey, setSlowKey] = useState<string | null>(null);
  const frameLoading = ready && loadedKey !== runKey;
  const frameSlow = frameLoading && slowKey === runKey;
  const waitingStages = useMemo(() => waitStages(label), [label]);
  const answeringStages = useMemo(() => loadStages(label), [label]);

  useEffect(() => {
    if (!frameLoading) return undefined;
    const timer = window.setTimeout(() => setSlowKey(runKey), FRAME_LOAD_SLOW_MS);
    return () => window.clearTimeout(timer);
  }, [frameLoading, runKey]);

  const reachability: 'waiting' | 'ready' | 'unreachable' = ready
    ? 'ready'
    : gaveUp
      ? 'unreachable'
      : 'waiting';

  if (!src) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center surface-dark bg-ink-deep p-6 text-center font-mono text-sm text-pearl-100">
        This service has no valid address.
      </div>
    );
  }

  if (reachability !== 'ready') {
    return (
      <div
        className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 surface-dark bg-ink-deep p-6 text-center text-pearl-100"
        aria-busy={reachability === 'waiting' ? 'true' : undefined}
      >
        {reachability === 'waiting' ? (
          <StagedLoader stages={waitingStages} />
        ) : (
          <div role="alert" className="flex max-w-md flex-col items-center gap-4">
            <p className="m-0 font-mono text-sm text-pearl-100">
              {label} is not listening yet. Start it from the Shell tab, or retry if it is still
              starting.
            </p>
            <Button
              variant="secondary"
              size="sm"
              iconName="refresh"
              onClick={() => {
                setAttempt((count) => count + 1);
                void refetch();
              }}
            >
              Retry
            </Button>
          </div>
        )}
        <p className="m-0 max-w-md font-mono text-xs text-pearl-200">
          The web UI is served from your lab container.
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-pearl-100">
      {/* Slim (36px) action row above the page: reload and open in a new tab. The frame gets the rest. */}
      <div className="lab-on-dark flex h-9 shrink-0 items-center justify-end gap-1 surface-dark bg-ink-deep px-2">
        <IconButton
          icon="refresh"
          label={`Reload ${label}`}
          size="sm"
          onClick={() => setAttempt((count) => count + 1)}
        />
        <Button variant="ghost" size="sm" iconName="external-link" href={src} external>
          Open in new tab
        </Button>
      </div>
      <div className="relative flex min-h-0 flex-1 flex-col" aria-busy={frameLoading || undefined}>
        {frameLoading ? (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 surface-dark bg-ink-deep p-6 text-center">
            <StagedLoader stages={answeringStages} />
            <p className="m-0 max-w-md font-mono text-xs text-pearl-200">
              {frameSlow
                ? `${label} is taking longer than usual. It may still be starting.`
                : `${label} can take a while to start the first time.`}
            </p>
            {frameSlow ? (
              <Button
                variant="secondary"
                size="sm"
                iconName="refresh"
                onClick={() => setAttempt((count) => count + 1)}
              >
                Reload {label}
              </Button>
            ) : null}
          </div>
        ) : null}
        <iframe
          key={runKey}
          title={`${label} (lab service)`}
          src={src}
          allow="clipboard-read; clipboard-write"
          sandbox="allow-scripts allow-same-origin allow-forms"
          onLoad={() => setLoadedKey(runKey)}
          className="h-full min-h-0 w-full flex-1 border-0 bg-pearl-100"
        />
      </div>
    </div>
  );
});

export default BrowserFrame;
