import type { ReactNode } from 'react';
import { Button, Icon, ProgressBar } from '@/shared/components';
import { getErrorMessage } from '@/shared/services';
import { safeHttpUrl } from '@/shared/utils';
import { StagedLoader } from './StagedLoader';
import { TerminalFrame } from './TerminalFrame';

const BOOT_STAGES = ['Starting lab environment', 'Attaching terminal', 'Almost ready'] as const;

export type EnvironmentPanelState =
  'none' | 'pending' | 'running' | 'reconnecting' | 'stopped' | 'error' | 'timeout';

/** The part of an environment the panel renders: its terminal URL (lab or quiz terminal). */
export interface EnvironmentPanelInstance {
  terminalWsUrl: string | null;
}

export interface EnvironmentPanelProps {
  state: EnvironmentPanelState;
  instance: EnvironmentPanelInstance | null;
  error: unknown | null;
  onStart: () => void;
  onRestart: () => void;
  onRetry: () => void;
  startPending: boolean;
  otherActive: { labName: string } | null;
  onEndOther: () => void;
  reloadKey?: number;
  children?: ReactNode;
}

function DarkState({
  icon,
  title,
  message,
  action,
}: {
  icon: 'terminal' | 'refresh' | 'stop' | 'error';
  title: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 bg-ink-deep p-8 text-center text-pearl-100">
      <div className="flex size-12 items-center justify-center rounded-full bg-pearl-100/10 text-pearl-100">
        <Icon name={icon} size={22} />
      </div>
      <div className="flex max-w-md flex-col gap-1">
        <h3 className="m-0 font-mono text-sm font-bold tracking-tight text-pearl-100">{title}</h3>
        {message ? (
          <p className="m-0 font-mono text-xs leading-relaxed text-pearl-200">{message}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

/**
 * Right-pane terminal viewport for the learner's lab environment. Renders on the deep-ink
 * terminal canvas across all states so bootstrapping, live ttyd stream, and restart transitions
 * match the DataCamp-style dark studio frame cleanly without flash or nested scrollbars.
 */
export function EnvironmentPanel({
  state,
  instance,
  error,
  onStart,
  onRestart,
  onRetry,
  startPending,
  otherActive,
  onEndOther,
  reloadKey = 0,
  children,
}: EnvironmentPanelProps) {
  const terminalUrl = safeHttpUrl(instance?.terminalWsUrl);

  let content: ReactNode;

  if (state === 'none') {
    content = otherActive ? (
      <DarkState
        icon="terminal"
        title={`End ${otherActive.labName} to start this lab`}
        message="Only one lab environment can run at a time."
        action={
          <Button variant="secondary" size="sm" iconName="stop" onClick={onEndOther}>
            End other lab environment
          </Button>
        }
      />
    ) : (
      <DarkState
        icon="terminal"
        title="No lab environment running"
        action={
          <Button
            variant="secondary"
            size="sm"
            iconName="play"
            isLoading={startPending}
            loadingLabel="Starting lab environment…"
            onClick={onStart}
          >
            Start lab environment
          </Button>
        }
      />
    );
  } else if (state === 'pending') {
    content = (
      <div
        role="status"
        aria-live="polite"
        aria-label="Bootstrapping lab environment"
        className="flex flex-1 flex-col items-center justify-center gap-4 bg-ink-deep p-8 text-center text-pearl-100"
      >
        <StagedLoader stages={BOOT_STAGES} className="text-base font-bold" />
        <ProgressBar
          indeterminate
          value={0}
          label="Bootstrapping lab environment"
          size="sm"
          className="w-48"
        />
      </div>
    );
  } else if (state === 'running' && terminalUrl) {
    content = <TerminalFrame url={terminalUrl} reloadKey={reloadKey} />;
  } else if (state === 'running' || state === 'reconnecting') {
    content = (
      <DarkState
        icon="refresh"
        title="Reconnecting terminal…"
        action={
          <Button variant="secondary" size="sm" iconName="refresh" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    );
  } else if (state === 'stopped') {
    content = (
      <DarkState
        icon="stop"
        title="Lab environment stopped"
        action={
          <Button
            variant="secondary"
            size="sm"
            iconName="restart"
            isLoading={startPending}
            loadingLabel="Restarting lab environment…"
            onClick={onRestart}
          >
            Start lab environment
          </Button>
        }
      />
    );
  } else if (state === 'timeout') {
    content = (
      <DarkState
        icon="error"
        title="Lab environment timed out"
        action={
          <Button variant="secondary" size="sm" iconName="refresh" onClick={onRetry}>
            Retry
          </Button>
        }
      />
    );
  } else {
    content = (
      <DarkState
        icon="error"
        title="Lab environment allocation failed"
        message={
          error ? getErrorMessage(error, 'Could not allocate container namespace.') : undefined
        }
        action={
          <Button variant="secondary" size="sm" iconName="refresh" onClick={onRetry}>
            Retry Launch
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-ink-deep">
      {children}
      <div className="flex min-h-0 flex-1 flex-col">{content}</div>
    </div>
  );
}

export default EnvironmentPanel;
