import { useEffect, useRef, useState } from 'react';
import type {
  LabStepCheckResultDto,
  LabStepsStateDto,
  LearnerLabStepDto,
} from '@/features/labs/types';
import {
  getEffectiveLabTotalXp,
  getEffectiveStepXp,
  getStepHintDeduction,
} from '@/features/labs/utils/stepXp';
import { Button, EmptyState, Icon, IconButton, Markdown } from '@/shared/components';
import { ERROR_CODES } from '@/shared/constants/errorCodes';
import { getErrorMessage, getStatusCode, hasCode } from '@/shared/services';
import { cn } from '@/shared/utils';
import { RevealedHintsList, StepHintButton } from './HintsPanel';
import { LabCompletePanel } from './LabCompletePanel';
import { ScenarioPanel } from './ScenarioPanel';
import { StepPanel, type StepEnvironment, type StepPracticeResult } from './StepPanel';
import { StepResult } from './StepResult';

export interface StepsPaneProps {
  state: LabStepsStateDto;
  shownStepId: string | null;
  environment: StepEnvironment;
  staging: { pending: boolean; error: unknown | null; onRetry: () => void };
  result: LabStepCheckResultDto | null;
  checkError: unknown | null;
  checkPending: boolean;
  retryAfterSeconds: number | null;
  isRevealing: boolean;
  nextItem: { label: string; to: string } | null;
  backTo: string;
  /** The lab environment is running (the completion panel offers to end it). */
  environmentRunning: boolean;
  isEndingEnvironment: boolean;
  onEndEnvironment: () => void;
  onSelectStep: (stepId: string) => void;
  onCheck: (answer?: string) => void;
  onRetryCheck: () => void;
  onAdvance: () => void;
  onRevealHint: (hintIndex: number) => Promise<void>;
  onCollapseGuide: () => void;
  onNavigate: (to: string) => void;
}

interface StepChecklistItemProps {
  step: LearnerLabStepDto;
  isSelected: boolean;
  environment: StepEnvironment;
  staging: { pending: boolean; error: unknown | null; onRetry: () => void };
  result: LabStepCheckResultDto | null;
  checkError: unknown | null;
  checkPending: boolean;
  retryAfterSeconds: number | null;
  isRevealing: boolean;
  onSelectStep: (stepId: string) => void;
  onCheck: (answer?: string) => void;
  onRetryCheck: () => void;
  onAdvance: () => void;
  onRevealHint: (hintIndex: number) => Promise<void>;
}

/**
 * Single vertical step row:
 * - Passed steps show green hue + white check icon and can be clicked to revisit
 * - Locked future steps stay blurred/disabled with instructions hidden
 * - Only the active or revisited step expands inline, with the ghost Hint action on its header row
 * - Check button is omitted for task steps (the right dark terminal bar owns Run Checks)
 */
function StepChecklistItem({
  step,
  isSelected,
  environment,
  staging,
  result,
  checkError,
  checkPending,
  retryAfterSeconds,
  isRevealing,
  onSelectStep,
  onCheck,
  onRetryCheck,
  onAdvance,
  onRevealHint,
}: StepChecklistItemProps) {
  const [hintsVisible, setHintsVisible] = useState(true);
  const [revealError, setRevealError] = useState<unknown | null>(null);

  const isPassed = step.status === 'passed';
  const isLocked = step.status === 'locked';
  const readOnly = isPassed;

  const effectiveXp = getEffectiveStepXp(step);
  const hintDeduction = getStepHintDeduction(step);

  const unreachable = hasCode(checkError, ERROR_CODES.LAB_ENV_UNREACHABLE);
  const rateLimited = getStatusCode(checkError) === 429;

  const practiceResult: StepPracticeResult | null =
    result !== null && result.stepId === step.stepId && result.alreadyPassed
      ? result.passed
        ? 'passing'
        : 'not_passing'
      : null;

  // The final step's pass is shown too (with a "Finish lab" action): it is how the learner reaches
  // the completion summary without a reload, while the environment keeps running.
  const showResult =
    result !== null && result.stepId === step.stepId && (!result.alreadyPassed || !result.passed);

  const answerRejected =
    result !== null && result.stepId === step.stepId && !result.passed && !result.alreadyPassed;

  async function handleReveal(hintIndex: number) {
    setRevealError(null);
    setHintsVisible(true);
    try {
      await onRevealHint(hintIndex);
    } catch (error) {
      setRevealError(error);
    }
  }

  return (
    <div
      className={cn(
        'rounded-md p-3 [transition:background-color_var(--motion-color)]',
        isPassed ? 'bg-check-success/10' : isSelected ? 'bg-paper' : 'bg-paper/55',
        isLocked && 'opacity-75',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          disabled={isLocked}
          onClick={() => onSelectStep(step.stepId)}
          className={cn(
            'state-layer flex min-w-0 flex-1 items-start gap-2.5 rounded-sm text-left',
            isLocked ? 'cursor-not-allowed' : 'cursor-pointer',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-caption font-bold',
              isPassed
                ? 'bg-check-success text-pearl-100'
                : isSelected
                  ? 'bg-ink text-pearl-100'
                  : 'bg-surface text-card-foreground',
            )}
          >
            {isPassed ? <Icon name="check" size={12} /> : step.position}
          </span>

          <span
            className={cn(
              'pt-0.5 text-xs font-medium text-card-foreground',
              isLocked && 'select-none',
            )}
          >
            {step.title}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-2.5 pt-0.5">
          {isSelected && step.hints.total > 0 ? (
            <StepHintButton
              hints={step.hints}
              pending={isRevealing}
              revealedVisible={hintsVisible}
              onToggleRevealed={() => setHintsVisible((v) => !v)}
              onReveal={handleReveal}
            />
          ) : null}

          <span
            className="font-mono text-micro text-muted tabular-nums"
            title={
              hintDeduction > 0
                ? `${effectiveXp} XP (${hintDeduction} XP hint deducted)`
                : `${effectiveXp} XP`
            }
          >
            {effectiveXp} XP
          </span>
        </div>
      </div>

      {isSelected ? (
        <div className="motion-fade-in mt-3 flex min-w-0 flex-col gap-4 pl-7">
          <StepPanel
            key={step.stepId}
            step={step}
            environment={environment}
            staging={staging}
            onCheck={onCheck}
            checkPending={checkPending}
            retryAfterSeconds={retryAfterSeconds}
            readOnly={readOnly}
            practiceResult={practiceResult}
            answerRejected={answerRejected}
            hideTitle
            hideTaskCheckButton
          />

          {unreachable ? (
            <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-error">
              <span>The lab environment did not respond. Nothing was recorded.</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={onRetryCheck}
                status={checkPending ? 'loading' : 'idle'}
                statusLabels={{ loading: 'Retrying…' }}
                loadingLabel="Retrying check…"
              >
                Try again
              </Button>
            </div>
          ) : null}

          {checkError !== null && !unreachable && !rateLimited ? (
            <p role="alert" className="m-0 text-sm text-error">
              {getErrorMessage(checkError)}
            </p>
          ) : null}

          {showResult ? <StepResult result={result} onNext={onAdvance} /> : null}

          <RevealedHintsList hints={step.hints} visible={hintsVisible} error={revealError} />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Left DataCamp-style Scenario & Steps guide pane:
 * - Header shows panel title, total available XP in this lab (after hint deductions), and collapse trigger
 * - Scenario intro (markdown)
 * - Vertical Steps checklist showing only the active/revisited step inline, with inline Hint button
 *   on the step header row and task check ownership in the dark terminal bar
 */
export function StepsPane({
  state,
  shownStepId,
  environment,
  staging,
  result,
  checkError,
  checkPending,
  retryAfterSeconds,
  isRevealing,
  nextItem,
  backTo,
  environmentRunning,
  isEndingEnvironment,
  onEndEnvironment,
  onSelectStep,
  onCheck,
  onRetryCheck,
  onAdvance,
  onRevealHint,
  onCollapseGuide,
  onNavigate,
}: StepsPaneProps) {
  const shownStep = state.steps.find((step) => step.stepId === shownStepId) ?? null;
  const completed = state.completedAt !== null && shownStep === null;
  const completeRef = useRef<HTMLDivElement>(null);
  // Bring the completion summary into view when the lab is finished (it sits above the step list).
  useEffect(() => {
    if (!completed) return;
    completeRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [completed]);
  const effectiveTotalXp = getEffectiveLabTotalXp(state);
  const passedStepCount = state.steps.filter((step) => step.status === 'passed').length;
  const taskGroups = state.tasks.map((task, index) => ({
    task,
    number: index + 1,
    steps: state.steps.filter((step) => step.taskId === task.id),
  }));
  const ungroupedSteps = state.steps.filter(
    (step) => !state.tasks.some((task) => task.id === step.taskId),
  );
  const renderStep = (step: LearnerLabStepDto) => {
    const isSelected = step.stepId === shownStepId && !completed;
    return (
      <StepChecklistItem
        key={step.stepId}
        step={step}
        isSelected={isSelected}
        environment={environment}
        staging={staging}
        result={result}
        checkError={isSelected ? checkError : null}
        checkPending={checkPending}
        retryAfterSeconds={retryAfterSeconds}
        isRevealing={isRevealing}
        onSelectStep={onSelectStep}
        onCheck={onCheck}
        onRetryCheck={onRetryCheck}
        onAdvance={onAdvance}
        onRevealHint={onRevealHint}
      />
    );
  };

  return (
    <section
      aria-label="Lab scenario and steps"
      className="lab-guide flex min-h-0 min-w-0 flex-1 flex-col bg-card"
    >
      {/* DataCamp Panel Header: Icon + Label | Total Lab XP | Collapse Button */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-2 bg-paper/70 px-4">
        <div className="flex min-w-0 items-center gap-2">
          <Icon name="terminal" size={16} className="shrink-0 text-muted" />
          <h2 className="m-0 truncate text-sm font-semibold text-card-foreground">
            Lab scenario and steps
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span
            className="font-mono text-xs font-medium text-muted tabular-nums"
            title="Total XP available in this lab"
          >
            {effectiveTotalXp} XP
          </span>
          <IconButton
            icon="panel-close"
            label="Collapse Guide"
            size="sm"
            onClick={onCollapseGuide}
          />
        </div>
      </header>

      {/* Scrollable Scenario + Steps Body */}
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4 text-card-foreground max-lg:pb-24">
        {state.scenarioIntro.trim() ? (
          <ScenarioPanel markdown={state.scenarioIntro} defaultOpen />
        ) : null}

        {completed && state.completedAt !== null ? (
          <div ref={completeRef} className="scroll-mt-4">
            <LabCompletePanel
              completedAt={state.completedAt}
              completionBonus={state.completionBonus}
              bonusAwarded={result?.completion?.bonusAwarded ?? null}
              totals={state.totals}
              effectiveTotalXp={effectiveTotalXp}
              graceExpiresAt={environmentRunning ? (state.activeInstance?.expiresAt ?? null) : null}
              onEndEnvironment={environmentRunning ? onEndEnvironment : undefined}
              isEndingEnvironment={isEndingEnvironment}
              next={nextItem}
              backTo={backTo}
            />
          </div>
        ) : null}

        {state.steps.length === 0 ? (
          <EmptyState icon="lab" title="This lab has no steps yet" />
        ) : (
          <div className="flex flex-col gap-3">
            <h3 className="m-0 flex items-baseline justify-between gap-2 text-sm font-semibold text-card-foreground">
              <span>Steps</span>
              <span className="font-mono text-xs font-normal text-muted tabular-nums">
                {passedStepCount} of {state.steps.length}
              </span>
            </h3>

            <div className="flex flex-col gap-6">
              {taskGroups.map(({ task, number, steps }) => {
                const taskPassed = steps.filter((step) => step.status === 'passed').length;
                return (
                  <section
                    key={task.id}
                    aria-label={`Task ${number}: ${task.title}`}
                    className="flex flex-col gap-3"
                  >
                    <header className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="font-mono text-caption font-semibold uppercase tracking-wide text-muted">
                          Task {number}
                        </span>
                        <h4 className="m-0 text-sm font-semibold break-words text-card-foreground">
                          {task.title}
                        </h4>
                      </div>
                      <span
                        className="shrink-0 pt-0.5 font-mono text-xs text-muted tabular-nums"
                        title="Steps passed in this task"
                      >
                        {taskPassed}/{steps.length} passed
                      </span>
                    </header>

                    {task.instructions.trim() ? (
                      <Markdown variant="compact">{task.instructions}</Markdown>
                    ) : null}

                    <div className="flex flex-col gap-2">{steps.map(renderStep)}</div>
                  </section>
                );
              })}

              {ungroupedSteps.length > 0 ? (
                <div className="flex flex-col gap-2">{ungroupedSteps.map(renderStep)}</div>
              ) : null}
            </div>
          </div>
        )}

        {completed && nextItem ? (
          <div>
            <Button
              variant="primary"
              size="sm"
              iconName="arrow-right"
              iconPosition="right"
              onClick={() => onNavigate(nextItem.to)}
            >
              {nextItem.label}
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default StepsPane;
