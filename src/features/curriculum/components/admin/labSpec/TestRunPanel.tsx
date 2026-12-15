import { Button, CodeBlock, FieldError, Icon, InlineAlert } from '@/shared/components';
import { useRetryAfter } from '@/shared/hooks';
import { getErrorMessage, getStatusCode } from '@/shared/services/apiError';
import { useTestRun } from '@/features/labs/hooks/useAdminLabs';
import type { TestRunResultDto } from '@/features/labs/types/admin';

// "Test run" of one step in the admin's own lab environment (`POST /admin/labs/:labId/test-run`).
// The server runs the scenario setup (fresh environment), the setup of every step up to and
// including this one, then this step's check, against the SAVED spec. Nothing is written to
// learner progress.

export interface TestRunPanelProps {
  /** Null while the lab is not saved yet. */
  labId: number | null;
  stepId: string;
  /** The step exists in the saved spec. */
  saved: boolean;
  /** The editor holds unsaved changes. */
  dirty: boolean;
  disabled?: boolean;
}

function reasonLabel(result: TestRunResultDto): string {
  if (result.passed) return 'Check passed';
  if (result.reason === 'timeout') return 'Check timed out';
  return 'Check did not pass';
}

export function TestRunPanel({ labId, stepId, saved, dirty, disabled = false }: TestRunPanelProps) {
  const run = useTestRun(labId ?? 0);
  const retry = useRetryAfter(run.error);
  const canRun = labId !== null && saved && !disabled && !retry.blocked;
  const error = run.error && getStatusCode(run.error) !== 429 ? run.error : null;
  const runningReset = run.isPending && run.variables?.reset === true;
  const runningPlain = run.isPending && run.variables?.reset !== true;

  let note: string | null = null;
  if (labId === null) note = 'Save the lab to test its steps.';
  else if (!saved) note = 'Save the lab to test this step: only saved steps can be run.';
  else if (dirty) note = 'Test runs use the saved version. Unsaved edits are not included.';

  return (
    <div className="flex flex-col gap-3">
      <span className="input-label">Test run</span>
      {note ? (
        <InlineAlert tone={saved && labId !== null ? 'info' : 'warning'}>{note}</InlineAlert>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          size="sm"
          iconName="play"
          isLoading={runningPlain}
          statusLabels={{ loading: 'Running…' }}
          disabled={!canRun}
          onClick={() => {
            if (!run.isPending) run.mutate({ stepId });
          }}
        >
          {retry.blocked ? `Try again in ${retry.secondsLeft}s` : 'Run up to this step'}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          iconName="refresh"
          isLoading={runningReset}
          statusLabels={{ loading: 'Resetting…' }}
          disabled={!canRun}
          onClick={() => {
            if (!run.isPending) run.mutate({ stepId, reset: true });
          }}
        >
          Reset &amp; run
        </Button>
      </div>
      <p className="text-sm text-muted">
        Run up to this step reuses your running environment; Reset &amp; run starts a fresh one and
        replays the scenario and step setup commands first.
      </p>
      <FieldError message={error ? getErrorMessage(error) : undefined} />
      {run.data && run.data.stepId === stepId ? <RunResult result={run.data} /> : null}
    </div>
  );
}

function RunResult({ result }: { result: TestRunResultDto }) {
  const details = [
    result.exitCode !== null ? `Exit code ${result.exitCode}` : null,
    result.statusCode !== null ? `HTTP status ${result.statusCode}` : null,
    `${result.durationMs} ms`,
    result.fresh ? 'Fresh environment' : 'Reused environment',
  ].filter((detail): detail is string => detail !== null);

  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-2 text-sm font-medium text-card-foreground">
          <Icon
            name={result.passed ? 'check-circle' : 'error'}
            size={18}
            className={result.passed ? 'text-success' : 'text-signal'}
          />
          {reasonLabel(result)}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 font-mono text-xs text-muted">
          {details.map((detail) => (
            <span key={detail}>{detail}</span>
          ))}
        </span>
      </div>
      <p className="text-sm text-muted">
        {result.ranSetupFor.length > 0
          ? `Setup ran for: ${result.ranSetupFor.join(', ')}.`
          : 'No step setup commands ran.'}
      </p>
      {result.output ? (
        <div className="flex min-w-0 flex-col gap-2">
          <span className="input-label">Output</span>
          <CodeBlock code={result.output} />
        </div>
      ) : null}
      {result.terminalWsUrl ? (
        <div>
          <Button
            variant="ghost"
            size="sm"
            iconName="terminal"
            href={result.terminalWsUrl}
            external
          >
            Open terminal
          </Button>
        </div>
      ) : null}
    </div>
  );
}
