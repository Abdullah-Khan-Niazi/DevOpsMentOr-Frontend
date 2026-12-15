import type { QuizStatusDto } from '@/features/progress/types';
import { Button } from '@/shared/components/Button';
import { Countdown } from '@/shared/components/Countdown';
import { Icon } from '@/shared/components/Icon';
import { ErrorState } from '@/shared/components/ErrorState';
import { Markdown } from '@/shared/components/Markdown';
import { formatDuration } from '@/shared/utils';
import { QuizHeader } from './QuizHeader';

export interface QuizIntroProps {
  status: QuizStatusDto;
  onStart: () => void;
  onResume: () => void;
  onReview: () => void;
  /** Fired when the retry cooldown or daily cap elapses, so the page can refetch the status. */
  onRetryAvailable?: () => void;
  startPending: boolean;
  startError: unknown;
}

/** Quiz landing view: what the quiz is, its limits, the XP at stake and the primary action. */
export function QuizIntro({
  status,
  onStart,
  onResume,
  onReview,
  onRetryAvailable,
  startPending,
  startError,
}: QuizIntroProps) {
  const hasAttemptCap = status.maxAttemptsPerDay > 0;
  const blocked = status.nextAttemptAt !== null;
  const timeLimit = status.timeLimitMinutes
    ? formatDuration({ minutes: status.timeLimitMinutes })
    : 'No time limit';

  const canStart = !status.isPassed && (status.questionCount > 0 || status.openAttemptId !== null);

  const actions = (
    <>
      {canStart ? (
        status.openAttemptId !== null ? (
          <Button onClick={onResume} iconName="arrow-right" iconPosition="right">
            Resume quiz
          </Button>
        ) : (
          <Button
            onClick={onStart}
            status={startPending ? 'loading' : 'idle'}
            statusLabels={{ loading: 'Starting…' }}
            loadingLabel="Starting your attempt"
            disabled={blocked}
            iconName="play"
          >
            Start quiz
          </Button>
        )
      ) : null}
      {status.passedAttemptId !== null || status.lastAttempt !== null ? (
        <Button variant="secondary" onClick={onReview}>
          Review answers
        </Button>
      ) : null}
    </>
  );

  const stats: Array<{ label: string; value: string }> = [
    { label: 'Questions', value: String(status.questionCount) },
    { label: 'Passing score', value: `${status.passingScore}%` },
    { label: 'Time limit', value: timeLimit },
  ];
  if (hasAttemptCap) {
    stats.push({
      label: 'Attempts today',
      value: `${status.attemptsUsedToday} of ${status.maxAttemptsPerDay}`,
    });
  }
  if (status.bestScore !== null) stats.push({ label: 'Best score', value: `${status.bestScore}%` });

  return (
    <section className="flex flex-col gap-8">
      <QuizHeader title={status.title} actions={actions} />

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <div className="flex min-w-0 flex-col gap-6">
          {status.description ? <Markdown variant="compact">{status.description}</Markdown> : null}

          <div className="flex flex-col gap-2 text-base text-text-secondary">
            {status.totalPoints > 0 ? <p>Earn up to {status.totalPoints} XP.</p> : null}
            {status.penalties.wrongAnswerMax > 0 ? (
              <p>Wrong answers cost up to {status.penalties.wrongAnswerMax} XP.</p>
            ) : null}
            {status.hasTerminalQuestions && status.penalties.terminalGuessMax > 0 ? (
              <p>
                Guessing a lab answer without running the command costs up to{' '}
                {status.penalties.terminalGuessMax} XP.
              </p>
            ) : null}
            <p>
              You get feedback after every answer. Press a letter or number to pick an option and
              Enter to submit and continue.
            </p>
            {status.lastAttempt && !status.isPassed ? (
              <p>Your last attempt scored {status.lastAttempt.score}%.</p>
            ) : null}
            {status.isPassed ? (
              <p className="flex items-center gap-2 font-medium text-check-success [--accent-icon:var(--accent-success)]">
                <Icon name="check-circle" size={20} selected />
                You have passed this quiz.
              </p>
            ) : null}
            {blocked && status.nextAttemptAt ? (
              <p>
                You can try again in{' '}
                <Countdown
                  until={status.nextAttemptAt}
                  format="auto"
                  onElapsed={onRetryAvailable}
                />
              </p>
            ) : null}
          </div>

          {/* Staff create quizzes in the control panel; one without active questions cannot start (QUIZ_EMPTY). */}
          {status.questionCount === 0 && !status.isPassed ? (
            <p className="text-sm font-medium text-text-secondary">
              This quiz has no questions yet.
            </p>
          ) : null}

          {startError != null ? (
            <ErrorState compact error={startError} onRetry={onStart} retrying={startPending} />
          ) : null}
        </div>

        <dl className="flex flex-col gap-4 lg:sticky lg:top-(--gutter-app)">
          {stats.map((stat) => (
            <div key={stat.label} className="flex items-baseline justify-between gap-4">
              <dt className="text-sm text-text-tertiary">{stat.label}</dt>
              <dd className="text-lg font-semibold tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
