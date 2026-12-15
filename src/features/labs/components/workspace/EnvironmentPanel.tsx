import type { ReactNode } from 'react';
import { Button, Icon, ProgressBar } from '@/shared/components';
import { getErrorMessage } from '@/shared/services';
import { safeHttpUrl } from '@/shared/utils';
import { StagedLoader } from './StagedLoader';
import { TerminalFrame } from './TerminalFrame';

const BOOT_STAGES = ['Starting lab environment', 'Attaching terminal', 'Almost ready'] as const;

export type EnvironmentPanelState =
  | 'none'
  | 'pending'
  | 'running'
  | 'reconnecting'
  | 'stopped'
  /** The environment this page was using is gone (expired, ended elsewhere or by the learner). */
  | 'ended'
  | 'error'
  | 'timeout';

/** The part of an environment the panel renders: its terminal URL (lab or quiz terminal). */
export interface EnvironmentPanelInstance {
  terminalWsUrl: string | null;
}

/** One label/value line of the pre-start summary (difficulty, time, steps, XP). */
export interface EnvironmentPanelFact {
  label: string;
  value: string;
}

/** Notice shown before Start when passed steps were done on a machine that no longer exists. */
export interface EnvironmentStaleNotice {
  onStartOver: () => void;
  onContinue: () => void;
}

function StaleNotice({ notice }: { notice: EnvironmentStaleNotice }) {
  return (
    <div
      role="note"
      className="lab-on-dark flex max-w-md flex-col gap-3 rounded-md bg-pearl-100/10 p-4 text-left font-mono text-xs leading-relaxed text-pearl-100"
    >
      <p className="m-0">
        Your passed steps were done in an earlier environment, so this fresh machine does not have
        that work. Checks for later steps can fail until you redo it.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" iconName="restart" onClick={notice.onStartOver}>
          Start over from step 1
        </Button>
        <Button variant="ghost" size="sm" onClick={notice.onContinue}>
          Continue anyway
        </Button>
      </div>
    </div>
  );
}

export interface EnvironmentPanelProps {
  state: EnvironmentPanelState;
  /** Lab name shown in the pre-start state. */
  labTitle?: string;
  /** Lab facts shown in the pre-start state. */
  facts?: EnvironmentPanelFact[];
  /** Pre-start sentence; defaults to the terminal wording. Pass one when the step is a web UI step. */
  startMessage?: string;
  /** Stale-progress notice (pre-start and ended states); null once dismissed or when not stale. */
  staleNotice?: EnvironmentStaleNotice | null;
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
    <div className="flex flex-1 flex-col items-center justify-center gap-4 surface-dark bg-ink-deep p-8 text-center text-pearl-100">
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
  labTitle = 'Lab environment',
  facts = [],
  startMessage = 'Your lab environment is not running. Start it to open the terminal and run checks.',
  staleNotice = null,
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
      <div className="flex flex-1 flex-col items-center justify-center gap-5 surface-dark bg-ink-deep p-8 text-center text-pearl-100">
        <div className="flex size-12 items-center justify-center rounded-full bg-pearl-100/10 text-pearl-100">
          <Icon name="terminal" size={22} />
        </div>
        <div className="flex max-w-md flex-col gap-1">
          <h3 className="m-0 font-mono text-sm font-bold tracking-tight text-pearl-100">
            {labTitle}
          </h3>
          <p className="m-0 font-mono text-xs leading-relaxed text-pearl-200">{startMessage}</p>
        </div>
        {facts.length > 0 ? (
          <dl className="m-0 grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-left font-mono text-xs">
            {facts.map((fact) => (
              <div key={fact.label} className="contents">
                <dt className="text-pearl-200">{fact.label}</dt>
                <dd className="m-0 text-pearl-100">{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {staleNotice ? <StaleNotice notice={staleNotice} /> : null}
        <Button
          variant="secondary"
          iconName="play"
          status={startPending ? 'loading' : 'idle'}
          statusLabels={{ loading: 'Starting lab…' }}
          loadingLabel="Starting lab environment…"
          onClick={onStart}
        >
          Start lab
        </Button>
        <p className="m-0 font-mono text-xs text-pearl-200">
          One environment runs at a time. It ends when you exit the lab or its time runs out.
        </p>
      </div>
    );
  } else if (state === 'pending') {
    content = (
      <div
        role="status"
        aria-live="polite"
        aria-label="Bootstrapping lab environment"
        className="flex flex-1 flex-col items-center justify-center gap-4 surface-dark bg-ink-deep p-8 text-center text-pearl-100"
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
            status={startPending ? 'loading' : 'idle'}
            statusLabels={{ loading: 'Restarting…' }}
            loadingLabel="Restarting lab environment…"
            onClick={onRestart}
          >
            Start lab environment
          </Button>
        }
      />
    );
  } else if (state === 'ended') {
    content = (
      <DarkState
        icon="stop"
        title="This environment ended"
        message="It was ended, or its time ran out. Your step progress is saved. Start a fresh environment to keep going."
        action={
          <div className="flex flex-col items-center gap-4">
            {staleNotice ? <StaleNotice notice={staleNotice} /> : null}
            <Button
              variant="secondary"
              size="sm"
              iconName="restart"
              status={startPending ? 'loading' : 'idle'}
              statusLabels={{ loading: 'Starting…' }}
              loadingLabel="Starting lab environment…"
              onClick={onStart}
            >
              Restart environment
            </Button>
          </div>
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
    <div className="flex min-h-0 flex-1 flex-col surface-dark bg-ink-deep">
      {children}
      <div className="flex min-h-0 flex-1 flex-col">{content}</div>
    </div>
  );
}

export default EnvironmentPanel;
