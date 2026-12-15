import { useEffect, useRef, useState, type ReactNode } from 'react';
import { generatePath, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CourseCompleteOverlay } from '@/features/curriculum/components/learn/CourseCompleteOverlay';
import { useCourseSequence } from '@/features/curriculum/hooks';
import {
  useAttempt,
  useCompleteAttempt,
  useQuizStatus,
  useStartAttempt,
  useSubmitAnswer,
} from '@/features/progress/hooks/useQuiz';
import { QuizPageSkeleton } from '@/features/progress/pages/QuizPageSkeleton';
import type {
  LearnerQuizQuestionDto,
  QuizAttemptResultDto,
  QuizAttemptStartDto,
} from '@/features/progress/types';
import {
  Button,
  ConfirmDialog,
  Countdown,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
} from '@/shared/components';
import { ERROR_CODES, QUERY_KEYS, ROUTES } from '@/shared/constants';
import { getErrorMessage, getStatusCode, hasCode } from '@/shared/services';
import { cn } from '@/shared/utils';
import { AnswerFeedback } from './AnswerFeedback';
import { QuestionRail } from './QuestionRail';
import { QuestionView } from './QuestionView';
import { QuizHeader } from './QuizHeader';
import { QuizProgressStrip } from './QuizProgressStrip';
import { QuizResult } from './QuizResult';
import {
  draftFromResponse,
  emptyDraft,
  responseKindOf,
  toResponse,
  type QuizAnswerDraft,
} from './QuestionResponses';
import { clearAttemptDrafts, loadDraft, saveDraft } from './quizDrafts';
import { TerminalQuestion } from './TerminalQuestion';

/** FE§4.5: an answer refused with STEP_STAGE_IN_PROGRESS waits before the attempt is refetched. */
const STAGE_IN_PROGRESS_WAIT_MS = 2_000;

export interface QuizRunnerProps {
  attemptId: number;
  /** Quiz title for the header row. */
  title: string;
}

/** Inline notice after a failed answer or completion. `retry` offers a repeat of that action. */
interface Notice {
  message: string;
  retry: boolean;
}

/** Starting draft of a question: empty for its response kind, `check` when the kind has no editor. */
function defaultDraft(question: LearnerQuizQuestionDto): QuizAnswerDraft {
  const kind = responseKindOf(question);
  return kind ? emptyDraft(kind) : { kind: 'check' };
}

/** Draft saved for this tab's session, kept only when it still fits the question's response kind. */
function restoredDraft(
  attemptId: number,
  question: LearnerQuizQuestionDto,
): QuizAnswerDraft | null {
  const saved = loadDraft(attemptId, question.questionId);
  return saved && saved.kind === responseKindOf(question) ? saved : null;
}

/** The attempt ran out of time: the result was finalized at or after its limit. */
function endedByTime(attempt: QuizAttemptStartDto, result: QuizAttemptResultDto): boolean {
  if (!attempt.expiresAt) return false;
  const limitSeconds = (Date.parse(attempt.expiresAt) - Date.parse(attempt.startedAt)) / 1000;
  return Number.isFinite(limitSeconds) && result.timeTakenSeconds >= limitSeconds;
}

/** Inline copy for the answer errors of FE§4.5; null when the error needs no message of its own. */
function answerErrorMessage(error: unknown): string | null {
  if (hasCode(error, ERROR_CODES.QUESTION_ALREADY_ANSWERED)) {
    return 'This question was already answered. The attempt has been refreshed.';
  }
  if (hasCode(error, ERROR_CODES.INVALID_ANSWER_SHAPE)) {
    return 'This answer could not be sent. Reload the question and try again.';
  }
  if (hasCode(error, ERROR_CODES.TERMINAL_NOT_STAGED)) {
    return 'The lab environment for this question is being prepared again. Submit once it is ready.';
  }
  if (hasCode(error, ERROR_CODES.LAB_ENV_UNREACHABLE)) {
    return 'The lab environment could not be reached. Nothing was recorded.';
  }
  if (hasCode(error, ERROR_CODES.STEP_STAGE_IN_PROGRESS)) {
    return 'Another lab action is still running. Wait a moment, then try again.';
  }
  if (hasCode(error, ERROR_CODES.LAB_ACCESS_DENIED)) {
    return 'This lab needs a plan. Upgrade to answer this question.';
  }
  return null;
}

/** Notice for a failed answer or completion. Time-limit errors show no notice: the result replaces the runner. */
function noticeFor(error: unknown): Notice | null {
  if (error === null || error === undefined) return null;
  if (hasCode(error, ERROR_CODES.ATTEMPT_CLOSED, ERROR_CODES.QUIZ_TIME_EXPIRED)) return null;
  const known = answerErrorMessage(error);
  if (known) return { message: known, retry: hasCode(error, ERROR_CODES.LAB_ENV_UNREACHABLE) };
  return { message: getErrorMessage(error), retry: true };
}

function AttemptLoadError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const status = getStatusCode(error);
  if (hasCode(error, ERROR_CODES.ATTEMPT_NOT_FOUND) || status === 404) {
    return <EmptyState icon="error" title="This attempt could not be found." />;
  }
  if (status === 403) {
    return <EmptyState icon="lock" title="You do not have access to this attempt." />;
  }
  return <ErrorState error={error} onRetry={onRetry} />;
}

/**
 * One quiz attempt, one question at a time. Loads the attempt, keeps the answer drafts, answers
 * and completes it, and renders the result once the attempt is finished. Question position comes
 * from `?q=` (1-based). The page keys this component by `attemptId`.
 */
export function QuizRunner({ attemptId, title }: QuizRunnerProps) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const attemptQuery = useAttempt(attemptId);
  const attempt = attemptQuery.data?.attempt ?? null;
  const status = useQuizStatus(attempt?.quizId ?? null);
  const sequence = useCourseSequence({
    courseId: status.data?.courseId ?? null,
    moduleId: status.data?.moduleId ?? null,
    currentQuizId: attempt?.quizId ?? null,
    enabled: Boolean(status.data),
  });
  const submit = useSubmitAnswer(attemptId);
  const complete = useCompleteAttempt(attemptId);
  const restart = useStartAttempt(attempt?.quizId ?? 0);
  const completeMutate = complete.mutate;

  const [drafts, setDrafts] = useState<Record<number, QuizAnswerDraft>>({});
  const [expired, setExpired] = useState(false);
  const [restageToken, setRestageToken] = useState(0);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [justPassed, setJustPassed] = useState(false);
  const [stayToReview, setStayToReview] = useState(false);
  const [justAnsweredId, setJustAnsweredId] = useState<number | null>(null);
  const shapeErrorLogged = useRef(false);
  const continueRef = useRef<HTMLButtonElement>(null);

  const questions = attempt?.questions ?? [];
  const total = questions.length;
  const firstOpen = questions.findIndex((item) => item.response === null);
  // A learner may open answered questions and the first open one; nothing beyond it.
  const canOpen = (target: number) =>
    target >= 0 && target < total && (questions[target].response !== null || target === firstOpen);
  const requestedParam = searchParams.get('q');
  const requestedIndex = requestedParam === null ? Number.NaN : Number(requestedParam) - 1;
  const index =
    total === 0
      ? 0
      : Number.isInteger(requestedIndex) && canOpen(requestedIndex)
        ? requestedIndex
        : firstOpen >= 0
          ? firstOpen
          : total - 1;
  const question = questions[index] as LearnerQuizQuestionDto | undefined;
  const result = attemptQuery.data?.result ?? complete.data ?? null;
  const answeredCount = questions.filter((item) => item.response !== null).length;
  const unansweredCount = total - answeredCount;
  const timeUp = expired || (attempt !== null && result !== null && endedByTime(attempt, result));
  const hasAttempt = attempt !== null;
  const resultMissing = result === null;
  const questionAnswered = question !== undefined && question.response !== null;
  const answeredQuestionId = question?.questionId ?? null;

  // Keep `?q=` equal to the question on screen, so an unreachable or missing position is pinned
  // and answering the current question never moves the page on by itself.
  useEffect(() => {
    if (total === 0 || requestedParam === String(index + 1)) return;
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set('q', String(index + 1));
        return next;
      },
      { replace: true },
    );
  }, [total, index, requestedParam, setSearchParams]);

  // The time ran out but the server has no result yet: completing an expired attempt finalizes it.
  useEffect(() => {
    if (!expired || !hasAttempt || !resultMissing) return;
    if (complete.isPending || complete.isError) return;
    completeMutate(undefined, {
      onSuccess: (outcome) => {
        if (outcome.isPassed) setJustPassed(true);
      },
    });
  }, [expired, hasAttempt, resultMissing, complete.isPending, complete.isError, completeMutate]);

  // The attempt is over: its saved drafts are of no use any more.
  useEffect(() => {
    if (!resultMissing) clearAttemptDrafts(attemptId);
  }, [resultMissing, attemptId]);

  // After answering, Continue takes focus so Enter moves on.
  useEffect(() => {
    if (questionAnswered && justAnsweredId !== null && justAnsweredId === answeredQuestionId) {
      continueRef.current?.focus();
    }
  }, [questionAnswered, justAnsweredId, answeredQuestionId]);

  // A locked answer shows the response the server stored (survives a reload or a new tab); only an
  // unsubmitted question keeps a local draft (this tab's session storage).
  const draftOf = (item: LearnerQuizQuestionDto): QuizAnswerDraft =>
    draftFromResponse(item, item.response?.yourResponse ?? null) ??
    drafts[item.questionId] ??
    restoredDraft(attemptId, item) ??
    defaultDraft(item);

  const changeDraft = (questionId: number, next: QuizAnswerDraft) => {
    setDrafts((previous) => ({ ...previous, [questionId]: next }));
    saveDraft(attemptId, questionId, next);
  };

  const goTo = (target: number) => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.set('q', String(target + 1));
        return next;
      },
      { replace: true },
    );
    window.scrollTo({ top: 0 });
  };

  const handleAnswerError = (error: unknown) => {
    if (hasCode(error, ERROR_CODES.TERMINAL_NOT_STAGED)) {
      setRestageToken((token) => token + 1);
    }
    if (hasCode(error, ERROR_CODES.STEP_STAGE_IN_PROGRESS)) {
      window.setTimeout(() => {
        void queryClient.invalidateQueries({
          queryKey: QUERY_KEYS.progress.quizAttempt(attemptId),
        });
      }, STAGE_IN_PROGRESS_WAIT_MS);
    }
    if (hasCode(error, ERROR_CODES.QUIZ_TIME_EXPIRED)) {
      setExpired(true);
    }
    if (hasCode(error, ERROR_CODES.INVALID_ANSWER_SHAPE) && !shapeErrorLogged.current) {
      shapeErrorLogged.current = true;
      console.error('Quiz answer rejected: INVALID_ANSWER_SHAPE', error);
    }
  };

  const response = question ? toResponse(question, draftOf(question)) : null;
  const isCheckMode = question?.questionType === 'terminal' && question.terminal?.mode === 'check';

  const submitQuestion = () => {
    if (!question || question.response !== null || submit.isPending || response === null) return;
    const answeredId = question.questionId;
    submit.mutate(
      { questionId: answeredId, response },
      { onError: handleAnswerError, onSuccess: () => setJustAnsweredId(answeredId) },
    );
  };

  const finishQuiz = () => {
    completeMutate(undefined, {
      onSuccess: (outcome) => {
        if (outcome.isPassed) setJustPassed(true);
      },
    });
  };

  const requestFinish = () => {
    if (unansweredCount > 0) {
      setConfirmFinish(true);
      return;
    }
    finishQuiz();
  };

  /** Continue: the next open question, or finishing the quiz once everything is answered. */
  const continueQuiz = () => {
    if (firstOpen >= 0) {
      goTo(firstOpen);
      return;
    }
    finishQuiz();
  };

  const startNext = () => {
    restart.mutate(undefined, {
      onSuccess: (next) => {
        setSearchParams({ attempt: String(next.attemptId), q: '1' });
      },
    });
  };

  // Enter submits the answer, and once answered moves on. Typing fields and buttons keep their own Enter.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Enter' || event.repeat || event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!question || result !== null || confirmFinish || complete.isPending) return;
      const target = event.target as HTMLElement;
      if (target.closest('button, a, textarea, select, [role="dialog"]')) return;
      if (question.response !== null) {
        event.preventDefault();
        continueQuiz();
        return;
      }
      // Check mode is answered only by its own button, which waits for the environment.
      if (isCheckMode) return;
      event.preventDefault();
      submitQuestion();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (attemptQuery.isPending) return <QuizPageSkeleton variant="runner" />;
  if (attemptQuery.isError || attempt === null) {
    return (
      <AttemptLoadError error={attemptQuery.error} onRetry={() => void attemptQuery.refetch()} />
    );
  }

  const header = (actions?: ReactNode) => <QuizHeader title={title} actions={actions} />;

  if (result) {
    const courseId = status.data?.courseId ?? null;
    const moduleId = status.data?.moduleId;
    const next = sequence.nextItem
      ? {
          // A failed attempt does not gate progression (only the course certificate needs required
          // quizzes passed), so moving on stays possible but must not read like a pass.
          label: result.isPassed
            ? sequence.nextItem.crossesModule
              ? 'Continue to next module'
              : 'Continue to next item'
            : sequence.nextItem.crossesModule
              ? 'Skip to next module'
              : 'Skip to next item',
          to: sequence.nextItem.to,
        }
      : result.completedLessonIds.length > 0 && moduleId !== undefined
        ? {
            label: 'Continue to module',
            to: generatePath(ROUTES.LEARN_MODULE, { moduleId: String(moduleId) }),
          }
        : null;
    const restartNotice = noticeFor(restart.error);
    const showCourseComplete =
      result.isPassed &&
      justPassed &&
      !stayToReview &&
      sequence.ready &&
      sequence.nextItem === null &&
      sequence.isLastItemInCourse;

    return (
      <div className="flex flex-col gap-8">
        {header()}
        {restartNotice ? (
          <ErrorState
            compact
            message={restartNotice.message}
            onRetry={startNext}
            retrying={restart.isPending}
          />
        ) : null}
        <QuizResult
          result={result}
          timeUp={timeUp}
          onReview={() => {
            setStayToReview(true);
            setSearchParams({ attempt: String(attemptId), view: 'review' });
          }}
          onRetry={startNext}
          retryPending={restart.isPending}
          retryAt={status.data?.nextAttemptAt ?? null}
          onRetryAvailable={() => {
            void queryClient.invalidateQueries({
              queryKey: QUERY_KEYS.progress.quizStatus(attempt.quizId),
            });
          }}
          next={next}
        />
        <CourseCompleteOverlay
          open={showCourseComplete}
          courseTitle={sequence.courseTitle}
          onContinue={() =>
            navigate(courseId ? `${ROUTES.LEARN}?completedCourse=${courseId}` : ROUTES.LEARN)
          }
          secondaryAction={
            result.reviewAvailable
              ? {
                  label: 'Review answers',
                  onClick: () => {
                    setStayToReview(true);
                    setSearchParams({ attempt: String(attemptId), view: 'review' });
                  },
                }
              : undefined
          }
        />
      </div>
    );
  }

  if (total === 0 || !question) {
    return (
      <div className="flex flex-col gap-6">
        {header()}
        <EmptyState icon="error" title="This quiz has no questions yet." />
      </div>
    );
  }

  const submitNotice =
    submit.variables?.questionId === question.questionId ? noticeFor(submit.error) : null;
  const finishNotice = complete.isError ? noticeFor(complete.error) : null;
  const isTerminal = question.questionType === 'terminal';
  const isBucketSort = responseKindOf(question) === 'buckets';
  const draft = draftOf(question);
  const hasPlacements = draft.kind === 'buckets' && Object.keys(draft.placements).length > 0;
  const answerResult = question.response;

  return (
    <section aria-label="Quiz questions" className="flex min-h-0 flex-1 flex-col gap-6">
      {header(
        <>
          {attempt.expiresAt ? (
            <span className="flex items-center gap-1.5 text-base font-semibold tabular-nums text-card-foreground">
              <Icon name="timer" size={20} />
              <Countdown
                until={attempt.expiresAt}
                label="Time left"
                warnBelowSeconds={60}
                onElapsed={() => setExpired(true)}
              />
            </span>
          ) : null}
          <Button
            variant="secondary"
            onClick={requestFinish}
            status={complete.isPending ? 'loading' : 'idle'}
            statusLabels={{ loading: 'Scoring…' }}
            loadingLabel="Scoring your quiz"
          >
            Finish quiz
          </Button>
        </>,
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
        <p className="shrink-0 text-base font-semibold tabular-nums text-card-foreground">
          Question {index + 1} of {total}
        </p>
        <QuizProgressStrip
          questions={questions}
          currentIndex={index}
          onSelect={goTo}
          canOpen={canOpen}
        />
      </div>

      <div className="grid min-h-0 flex-1 gap-10 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-(--gutter-app)">
            <QuestionRail
              questions={questions}
              currentIndex={index}
              onSelect={goTo}
              canOpen={canOpen}
            />
          </div>
        </aside>

        <div
          className={cn(
            'flex min-h-0 min-w-0 flex-1 flex-col gap-6',
            !isTerminal && 'mx-auto w-full',
            !isTerminal && (isBucketSort ? 'max-w-5xl' : 'max-w-3xl'),
          )}
        >
          {isTerminal ? (
            <TerminalQuestion
              attemptId={attemptId}
              question={question}
              value={draftOf(question)}
              onChange={(next) => changeDraft(question.questionId, next)}
              disabled={submit.isPending || question.response !== null}
              onCheck={submitQuestion}
              checkPending={submit.isPending}
              restageToken={restageToken}
            />
          ) : (
            <QuestionView
              question={question}
              value={draftOf(question)}
              onChange={(next) => changeDraft(question.questionId, next)}
              disabled={submit.isPending}
              attemptId={attemptId}
            />
          )}

          {submitNotice ? (
            <ErrorState
              compact
              message={submitNotice.message}
              onRetry={submitNotice.retry ? submitQuestion : undefined}
              retrying={submit.isPending}
            />
          ) : null}
          {finishNotice ? (
            <ErrorState
              compact
              message={finishNotice.message}
              onRetry={finishNotice.retry ? requestFinish : undefined}
            />
          ) : null}

          {answerResult ? (
            <AnswerFeedback
              result={answerResult}
              question={question}
              continueLabel={firstOpen >= 0 ? 'Continue' : 'Finish quiz'}
              onContinue={continueQuiz}
              continueBusy={complete.isPending}
              continueRef={continueRef}
              className="mt-auto"
            />
          ) : !isCheckMode ? (
            <div className="sticky bottom-(--gutter-app) z-10 mt-auto flex items-center justify-end gap-4 bg-background pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-24 after:bg-background">
              {isBucketSort ? (
                <IconButton
                  icon="restart"
                  label="Reset all cards"
                  tooltipSide="top"
                  disabled={submit.isPending || !hasPlacements}
                  onClick={() => changeDraft(question.questionId, emptyDraft('buckets'))}
                  className="size-11! shrink-0 border! border-(--control-border)!"
                />
              ) : null}
              <p className="hidden text-sm text-text-tertiary sm:block">Press Enter to submit</p>
              <Button
                size="lg"
                onClick={submitQuestion}
                status={submit.isPending ? 'loading' : 'idle'}
                statusLabels={{ loading: 'Checking…' }}
                loadingLabel="Saving your answer"
                disabled={response === null}
                className="w-full sm:w-auto"
              >
                Submit answer
              </Button>
            </div>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={confirmFinish}
        tone="primary"
        title="Finish quiz?"
        message={`${unansweredCount} ${unansweredCount === 1 ? 'question is' : 'questions are'} unanswered and will score 0.`}
        confirmLabel="Finish quiz"
        cancelLabel="Keep answering"
        isLoading={complete.isPending}
        onCancel={() => setConfirmFinish(false)}
        onConfirm={() => {
          setConfirmFinish(false);
          finishQuiz();
        }}
      />
    </section>
  );
}

export default QuizRunner;
