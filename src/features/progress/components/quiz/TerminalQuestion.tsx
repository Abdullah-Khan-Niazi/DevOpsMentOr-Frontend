import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  EnvironmentPanel,
  type EnvironmentPanelState,
} from '@/features/labs/components/workspace/EnvironmentPanel';
import { useActiveInstance, useTerminateInstance } from '@/features/labs/hooks/useLabs';
import type { LabInstanceStatus } from '@/features/labs/types';
import { useStageTerminal } from '@/features/progress/hooks/useQuiz';
import type { LearnerQuizQuestionDto, TerminalStageDto } from '@/features/progress/types';
import { Button, EmptyState, ErrorState, Skeleton } from '@/shared/components';
import { ERROR_CODES, ROUTES } from '@/shared/constants';
import { hasCode, LONG_REQUEST_TIMEOUT_MS } from '@/shared/services';
import { QuestionView } from './QuestionView';
import type { QuizAnswerDraft } from './QuestionResponses';

/** FE§4.5: client budget for one staging request (the same 120 s as the server call). */
const STAGE_TIMEOUT_MS = LONG_REQUEST_TIMEOUT_MS;

export interface TerminalQuestionProps {
  attemptId: number;
  question: LearnerQuizQuestionDto;
  /** Local answer draft of this question (check mode keeps no draft). */
  value: QuizAnswerDraft;
  onChange: (next: QuizAnswerDraft) => void;
  /** Locks the answer editor and the check button: a submit is pending or the question is answered. */
  disabled: boolean;
  /** Submits the question through the runner; in check mode this sends `terminal_check`. */
  onCheck: () => void;
  checkPending: boolean;
  /** Changes when an answer was refused with TERMINAL_NOT_STAGED, so the environment is staged once more. */
  restageToken: number;
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 items-center justify-center p-6">{children}</div>;
}

/** Shown only while a stage request is in flight (never for a non-terminal question). */
function PreparingEnvironment() {
  return (
    <div role="status" aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-3 p-4">
      <Skeleton className="min-h-0 flex-1 rounded-md" />
      <p className="text-sm text-muted-foreground">Preparing lab environment</p>
    </div>
  );
}

/** Maps the learner's instance status onto the presentational environment pane states. */
function environmentStateOf(status: LabInstanceStatus): EnvironmentPanelState {
  switch (status) {
    case 'pending':
      return 'pending';
    case 'running':
      return 'running';
    case 'stopped':
    case 'terminated':
      return 'stopped';
    default:
      return 'error';
  }
}

/**
 * Terminal quiz question: the statement and response on the left, the learner's lab environment
 * on the right. Stages the environment once per attempt and question (ref guard, StrictMode safe)
 * and never for answered questions. Rendered only for `questionType === 'terminal'` by the runner.
 */
export function TerminalQuestion({
  attemptId,
  question,
  value,
  onChange,
  disabled,
  onCheck,
  checkPending,
  restageToken,
}: TerminalQuestionProps) {
  const terminal = question.terminal;
  // Quiz terminals are image instances (one per attempt), not lab instances: the stage response
  // is their source of truth for status and terminal URL. The lab active-instance read is used
  // only to detect a lab environment that blocks staging.
  const activeQuery = useActiveInstance(terminal !== null);
  const terminate = useTerminateInstance();
  const stage = useStageTerminal(attemptId);
  const stageMutate = stage.mutate;
  const stageIsPending = stage.isPending;
  const [stageRun, setStageRun] = useState(0);
  const [stageTimedOut, setStageTimedOut] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const firedKey = useRef<string | null>(null);

  const questionId = question.questionId;
  const answered = question.response !== null;
  const staged = terminal?.staged ?? null;
  // Only the stage result of this question counts (the hook is shared when the runner moves on).
  const environment: TerminalStageDto | null =
    stage.data && stage.variables?.questionId === questionId ? stage.data : null;
  const ready = environment !== null;
  const activeInstance = activeQuery.data ?? null;
  const otherInstance =
    activeInstance !== null &&
    activeInstance.instanceId !== (environment?.instanceId ?? staged?.instanceId)
      ? activeInstance
      : null;
  const activeLoading = activeQuery.isLoading;
  const isCheck = terminal?.mode === 'check';
  const checkReady = ready && environment.status === 'running';

  const startStage = useCallback(() => {
    setStageTimedOut(false);
    setStageRun((run) => run + 1);
    stageMutate({ questionId });
  }, [stageMutate, questionId]);

  // Fire once per attempt and question (plus one explicit restage token). Never for answered
  // questions, never while the active instance is still loading, and not while another lab runs.
  useEffect(() => {
    if (!terminal || answered || ready) return;
    if (activeLoading || otherInstance !== null) return;
    const key = `${attemptId}:${questionId}:${restageToken}`;
    if (firedKey.current === key) return;
    firedKey.current = key;
    startStage();
  }, [
    terminal,
    answered,
    ready,
    activeLoading,
    otherInstance,
    attemptId,
    questionId,
    restageToken,
    startStage,
  ]);

  // Client timeout for the pending stage request (FE§4.5: 120 s).
  useEffect(() => {
    if (!stageIsPending) return undefined;
    const id = window.setTimeout(() => setStageTimedOut(true), STAGE_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [stageIsPending, stageRun]);

  const timedOut = stageIsPending && stageTimedOut;
  const preparing = stageIsPending && !stageTimedOut;
  const stageError = stageIsPending ? null : stage.error;
  const accessDenied = hasCode(stageError, ERROR_CODES.LAB_ACCESS_DENIED);

  const retryEnvironment = () => {
    if (environment === null || environment.status === 'error') {
      startStage();
      return;
    }
    void activeQuery.refetch();
    setReloadKey((value) => value + 1);
  };

  const endOther = () => {
    if (otherInstance) terminate.mutate(otherInstance.instanceId);
  };

  const panel = (state: EnvironmentPanelState, terminalWsUrl: string | null = null) => (
    <EnvironmentPanel
      state={state}
      instance={state === 'none' || state === 'pending' ? null : { terminalWsUrl }}
      error={null}
      onStart={startStage}
      onRestart={startStage}
      onRetry={retryEnvironment}
      startPending={stageIsPending}
      otherActive={otherInstance ? { labName: otherInstance.labName } : null}
      onEndOther={endOther}
      reloadKey={reloadKey}
    />
  );

  let pane: ReactNode;
  if (accessDenied) {
    pane = (
      <Centered>
        <EmptyState
          icon="lock"
          title="This lab needs a plan"
          action={
            <Button href={ROUTES.BILLING} iconName="rocket">
              Upgrade
            </Button>
          }
        />
      </Centered>
    );
  } else if (environment) {
    pane = panel(environmentStateOf(environment.status), environment.terminalWsUrl);
  } else if (timedOut) {
    pane = (
      <Centered>
        <ErrorState title="The lab environment did not get ready." onRetry={startStage} />
      </Centered>
    );
  } else if (preparing) {
    pane = <PreparingEnvironment />;
  } else if (stageError) {
    pane = (
      <Centered>
        <ErrorState compact error={stageError} onRetry={startStage} />
      </Centered>
    );
  } else if (activeLoading) {
    pane = panel('pending');
  } else if (answered) {
    pane = (
      <Centered>
        <EmptyState icon="terminal" title="No lab environment for this question" />
      </Centered>
    );
  } else if (staged) {
    pane = panel('pending');
  } else {
    // No environment yet, or another lab's is active: the panel offers Start or End-other.
    pane = panel('none');
  }

  return (
    <div className="grid min-h-0 flex-1 gap-8 lg:grid-cols-2">
      <div className="flex min-h-0 min-w-0 flex-col gap-6">
        <QuestionView
          question={question}
          value={value}
          onChange={onChange}
          disabled={disabled}
          attemptId={attemptId}
        />
        {isCheck ? (
          <div>
            <Button
              onClick={onCheck}
              status={checkPending ? 'loading' : 'idle'}
              statusLabels={{ loading: 'Checking…' }}
              loadingLabel="Checking your work"
              disabled={disabled || !checkReady}
            >
              Check my work
            </Button>
          </div>
        ) : null}
      </div>
      <div className="flex min-h-[24rem] min-w-0 flex-1 flex-col overflow-hidden rounded-md bg-card">
        {pane}
      </div>
    </div>
  );
}

export default TerminalQuestion;
