import { memo, useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/components';
import { safeHttpUrl } from '@/shared/utils';
import { StagedLoader } from './StagedLoader';
import '../../styles/labs.css';

const TERMINAL_STAGES = [
  'Attaching terminal',
  'Connecting to your session',
  'Almost ready',
] as const;

/** A terminal that has not signalled `load` after this long is treated as unresponsive. */
const TERMINAL_LOAD_TIMEOUT_MS = 20_000;

export interface TerminalFrameProps {
  /** Terminal URL from the active lab environment. Rendered only when it is an absolute http(s) URL. */
  url: string;
  /** Changing this value remounts the frame (the toolbar reconnect action). */
  reloadKey: number;
}

/** Web terminal embed for the running lab environment. The terminal page owns its own session client. */
export const TerminalFrame = memo(function TerminalFrame({ url, reloadKey }: TerminalFrameProps) {
  const src = safeHttpUrl(url);
  const terminalOrigin = src ? new URL(src).origin : null;
  const wrapRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  // Loading is tracked per frame identity (reconnect or new URL restarts it) so no effect resets state.
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [timedOutKey, setTimedOutKey] = useState<string | null>(null);
  const loadKey = `${reloadKey}|${attempt}|${src ?? ''}`;
  const loading = loadedKey !== loadKey;
  const timedOut = loading && timedOutKey === loadKey;

  // Fallback for a terminal that never finishes loading: name it and offer a fresh frame.
  useEffect(() => {
    if (!src || !loading) return undefined;
    const timer = window.setTimeout(() => setTimedOutKey(loadKey), TERMINAL_LOAD_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [src, loading, loadKey]);

  // The pane resizes with the split handle and the window: tell the terminal page to refit.
  // Messages target the terminal origin only (never '*').
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || !terminalOrigin || typeof ResizeObserver === 'undefined') return undefined;
    let frame = 0;
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        frameRef.current?.contentWindow?.postMessage({ type: 'resize' }, terminalOrigin);
      });
    });
    observer.observe(wrap);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [terminalOrigin]);

  if (!src || !terminalOrigin) return null;

  return (
    <div
      ref={wrapRef}
      className="terminal-iframe-wrap relative flex min-h-0 flex-1 overflow-hidden"
      aria-busy={loading ? 'true' : undefined}
    >
      {loading && !timedOut ? (
        <div className="terminal-surface absolute inset-0 z-10 flex items-center justify-center">
          <StagedLoader stages={TERMINAL_STAGES} />
        </div>
      ) : null}
      {timedOut ? (
        <div
          role="alert"
          className="terminal-surface absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 p-6 text-center"
        >
          <p className="m-0 max-w-md font-mono text-sm text-pearl-100">
            The terminal did not finish loading. Your session may still be starting.
          </p>
          <Button
            variant="secondary"
            size="sm"
            iconName="refresh"
            onClick={() => setAttempt((count) => count + 1)}
          >
            Reload terminal
          </Button>
        </div>
      ) : null}
      <iframe
        key={`${reloadKey}|${attempt}`}
        ref={frameRef}
        title="Lab terminal"
        src={src}
        scrolling="no"
        allow="clipboard-read; clipboard-write"
        sandbox="allow-scripts allow-same-origin allow-forms"
        className="terminal-iframe absolute inset-y-0 left-0 h-full border-0"
        onLoad={(event) => {
          setLoadedKey(loadKey);
          event.currentTarget.contentWindow?.postMessage({ type: 'resize' }, terminalOrigin);
        }}
      />
    </div>
  );
});

export default TerminalFrame;
