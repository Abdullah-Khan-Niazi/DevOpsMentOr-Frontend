import type { QuizAttemptResultDto } from '@/features/progress/types';
import { Button } from '@/shared/components/Button';
import { Countdown } from '@/shared/components/Countdown';
import { Icon } from '@/shared/components/Icon';
import { Markdown } from '@/shared/components/Markdown';
import { XpDelta } from '@/shared/components/XpDelta';
import { cn, formatDuration, pluralize } from '@/shared/utils';
import { questionPreview } from './questionPreview';

export interface QuizResultProps {
  result: QuizAttemptResultDto;
  /** The attempt ended by its time limit (unanswered questions scored 0). */
  timeUp: boolean;
  onReview: () => void;
  onRetry: () => void;
  retryPending?: boolean;
  /** Cooldown or daily-cap expiry; Retry is disabled with a countdown until then. */
  retryAt: string | null;
  /** Fired when the retry countdown elapses, so the page can refetch the status. */
  onRetryAvailable?: () => void;
  next: { label: string; to: string } | null;
}

const RING_RADIUS = 52;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Score as a ring with a tick at the passing score. */
function ScoreRing({
  score,
  passingScore,
  passed,
}: {
  score: number;
  passingScore: number;
  passed: boolean;
}) {
  const clamped = Math.min(Math.max(score, 0), 100);
  const tickAngle = (Math.min(Math.max(passingScore, 0), 100) / 100) * 360;
  return (
    <div
      role="img"
      aria-label={`Score ${score}%, passing score ${passingScore}%`}
      className={cn('relative size-40 shrink-0', passed && 'motion-pop-in')}
    >
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
        <circle
          cx="60"
          cy="60"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="9"
          className="stroke-border"
        />
        <circle
          cx="60"
          cy="60"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - clamped / 100)}
          className={cn(
            'transition-[stroke-dashoffset] duration-(--duration-slower)',
            passed ? 'stroke-check-success' : 'stroke-signal',
          )}
        />
        <line
          x1={60 + RING_RADIUS - 7}
          y1="60"
          x2={60 + RING_RADIUS + 7}
          y2="60"
          strokeWidth="3"
          strokeLinecap="round"
          className="stroke-ink"
          transform={`rotate(${tickAngle} 60 60)`}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-4xl font-semibold tabular-nums text-card-foreground">{score}%</span>
      </div>
    </div>
  );
}

/**
 * Final result of a quiz attempt: score ring against the passing score, a pass or fail message,
 * XP, next steps (next item, review, try again with its cooldown) and the per-question breakdown.
 */
export function QuizResult({
  result,
  timeUp,
  onReview,
  onRetry,
  retryPending = false,
  retryAt,
  onRetryAvailable,
  next,
}: QuizResultProps) {
  const headline = result.isPassed ? 'You passed' : timeUp ? 'Time is up' : 'Not passed yet';
  const message = result.isPassed
    ? `You scored ${result.score}% and the passing score is ${result.passingScore}%.`
    : timeUp
      ? `Time ran out and unanswered questions scored 0. You need ${result.passingScore}% to pass.`
      : `You need ${result.passingScore}% to pass. Read the explanations, then try again.`;
  // Numbered like the quiz itself (the position the learner saw), whatever order the server lists it in.
  const breakdown = [...result.breakdown].sort((a, b) => a.position - b.position);

  const nextButton = next ? (
    <Button
      size="lg"
      variant={result.isPassed ? 'primary' : 'secondary'}
      href={next.to}
      iconName="arrow-right"
      iconPosition="right"
    >
      {next.label}
    </Button>
  ) : null;

  return (
    <section className="grid items-start gap-10 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
      <div className="flex flex-col gap-8 lg:sticky lg:top-(--gutter-app)">
        <div className="flex flex-wrap items-center gap-6">
          <ScoreRing
            score={result.score}
            passingScore={result.passingScore}
            passed={result.isPassed}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <p
              role="status"
              className={cn(
                'flex items-center gap-2 text-xl font-semibold',
                result.isPassed
                  ? 'text-check-success [--accent-icon:var(--accent-success)]'
                  : 'text-signal [--accent-icon:var(--accent-signal)]',
              )}
            >
              <Icon name={result.isPassed ? 'check-circle' : 'x-circle'} size={24} selected />
              {headline}
            </p>
            <p className="text-sm text-text-secondary">{message}</p>
          </div>
        </div>

        <dl className="grid grid-cols-3 gap-4">
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-text-tertiary">Correct</dt>
            <dd className="text-base font-semibold tabular-nums">
              {result.correctCount} of {result.totalQuestions}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-text-tertiary">Answered</dt>
            <dd className="text-base font-semibold tabular-nums">
              {result.answeredCount} of {result.totalQuestions}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-sm text-text-tertiary">Time taken</dt>
            <dd className="text-base font-semibold tabular-nums">
              {formatDuration({ seconds: result.timeTakenSeconds }) || '0 s'}
            </dd>
          </div>
        </dl>

        {(result.firstPass && result.xpAwarded > 0) || result.penaltiesTotal > 0 ? (
          <ul className="flex flex-col gap-2 text-sm">
            {result.firstPass && result.xpAwarded > 0 ? (
              <li className="flex items-center justify-between gap-3">
                <span className="text-text-secondary">Pass reward</span>
                <XpDelta delta={result.xpAwarded} />
              </li>
            ) : null}
            {result.penaltiesTotal > 0 ? (
              <li className="flex items-center justify-between gap-3">
                <span className="text-text-secondary">Penalties</span>
                <XpDelta delta={-result.penaltiesTotal} />
              </li>
            ) : null}
          </ul>
        ) : null}

        <div className="flex flex-wrap gap-3">
          {result.isPassed ? nextButton : null}
          {!result.isPassed ? (
            retryAt ? (
              <Button size="lg" variant="secondary" disabled>
                Try again in
                <Countdown
                  until={retryAt}
                  format="auto"
                  onElapsed={onRetryAvailable}
                  className="ms-1"
                />
              </Button>
            ) : (
              <Button
                size="lg"
                iconName="refresh"
                onClick={onRetry}
                status={retryPending ? 'loading' : 'idle'}
                statusLabels={{ loading: 'Starting…' }}
                loadingLabel="Starting a new attempt"
              >
                Try again
              </Button>
            )
          ) : null}
          {result.reviewAvailable ? (
            <Button size="lg" variant="secondary" onClick={onReview}>
              Review answers
            </Button>
          ) : null}
          {result.isPassed ? null : nextButton}
        </div>
      </div>

      {result.breakdown.length > 0 ? (
        <section aria-label="Question breakdown" className="flex min-w-0 flex-col gap-4">
          <h2 className="text-lg font-semibold text-card-foreground">Question breakdown</h2>
          <ol className="enter-stagger flex flex-col gap-6">
            {breakdown.map((item) => {
              return (
                <li key={item.questionId} className="flex gap-3">
                  <Icon
                    name={item.isCorrect ? 'check-circle' : 'x-circle'}
                    size={22}
                    selected
                    className={cn(
                      'mt-0.5 shrink-0',
                      item.isCorrect
                        ? 'text-check-success [--accent-icon:var(--accent-success)]'
                        : 'text-signal [--accent-icon:var(--accent-signal)]',
                    )}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="min-w-0 text-base font-semibold text-card-foreground">
                        {item.position}.{' '}
                        <span className="font-normal">{questionPreview(item.questionText)}</span>
                      </p>
                      <p className="shrink-0 text-sm tabular-nums text-text-secondary">
                        {pluralize(item.pointsEarned, 'point', 'points')}
                      </p>
                    </div>
                    {item.explanation ? (
                      <Markdown variant="compact">{item.explanation}</Markdown>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}
    </section>
  );
}
