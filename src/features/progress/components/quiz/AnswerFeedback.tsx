import type { Ref } from 'react';
import type { LearnerQuizQuestionDto, QuizAnswerResultDto } from '@/features/progress/types';
import { Button } from '@/shared/components/Button';
import { Icon } from '@/shared/components/Icon';
import { Markdown } from '@/shared/components/Markdown';
import { XpDelta } from '@/shared/components/XpDelta';
import { cn, pluralize } from '@/shared/utils';
import { AnswerLines } from './AnswerLines';
import { correctLines, labelsFor } from './quizAnswerLines';

export interface AnswerFeedbackProps {
  result: QuizAnswerResultDto;
  /** The answered question: its option texts and bucket labels name the correct answer. */
  question: LearnerQuizQuestionDto;
  /** Label of the primary action: `Continue`, or `Finish quiz` after the last question. */
  continueLabel: string;
  onContinue: () => void;
  continueBusy?: boolean;
  /** Receives focus when the panel appears, so Enter moves on without reaching for the mouse. */
  continueRef?: Ref<HTMLButtonElement>;
  className?: string;
}

/**
 * Instant feedback after one answer, pinned to the bottom of the viewport: correctness, points
 * earned, the XP penalties that applied, the guess disclosure, the correct answer of a wrong
 * answer (the server only sends it once the answer is locked), the explanation and the primary
 * Continue action.
 */
export function AnswerFeedback({
  result,
  question,
  continueLabel,
  onContinue,
  continueBusy = false,
  continueRef,
  className,
}: AnswerFeedbackProps) {
  // A wrong answer costs the wrong-answer penalty; a guessed answer costs the guess penalty even when correct.
  const wrongPenalty = result.isCorrect ? 0 : result.penalties.wrongAnswer;
  const guessPenalty = result.guessed ? result.penalties.guess : 0;
  const showCorrect = !result.isCorrect && result.correct !== null;

  return (
    <section
      role="status"
      aria-live="polite"
      data-outcome={result.isCorrect ? 'correct' : 'incorrect'}
      className={cn(
        'enter-rise flex flex-col gap-4 rounded-xl border p-5 shadow-lg sm:flex-row sm:items-start sm:justify-between',
        className,
        result.isCorrect
          ? 'border-check-success/50 bg-[color-mix(in_oklch,var(--accent-success)_12%,var(--paper))]'
          : 'border-signal/50 bg-[color-mix(in_oklch,var(--accent-signal)_10%,var(--paper))]',
      )}
    >
      <div className="flex min-w-0 flex-1 gap-3">
        <Icon
          name={result.isCorrect ? 'check-circle' : 'x-circle'}
          size={28}
          selected
          className={cn(
            'mt-0.5 shrink-0',
            result.isCorrect
              ? 'text-check-success [--accent-icon:var(--accent-success)]'
              : 'text-signal [--accent-icon:var(--accent-signal)]',
          )}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p
              className={cn(
                'text-lg font-semibold',
                result.isCorrect ? 'text-check-success' : 'text-signal',
              )}
            >
              {result.isCorrect ? 'Correct' : 'Not quite'}
            </p>
            <p className="text-sm tabular-nums text-text-secondary">
              {pluralize(result.pointsEarned, 'point', 'points')} earned
            </p>
            {wrongPenalty > 0 ? (
              <p className="flex items-center gap-2 text-sm text-text-secondary">
                Wrong answer <XpDelta delta={-wrongPenalty} />
              </p>
            ) : null}
            {guessPenalty > 0 ? (
              <p className="flex items-center gap-2 text-sm text-text-secondary">
                Guessed without running the command <XpDelta delta={-guessPenalty} />
              </p>
            ) : null}
          </div>
          {result.guessed ? (
            <p className="text-sm text-text-secondary">
              No command was run in the lab for this answer, so it counts as a guess.
            </p>
          ) : null}
          {showCorrect ? (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-semibold text-card-foreground">Correct answer</p>
              <div className="text-sm text-card-foreground">
                <AnswerLines lines={correctLines(result.correct, labelsFor(question))} />
              </div>
            </div>
          ) : null}
          {result.explanation ? (
            <div className="max-h-48 overflow-y-auto">
              <Markdown variant="compact">{result.explanation}</Markdown>
            </div>
          ) : null}
        </div>
      </div>
      <Button
        ref={continueRef}
        size="lg"
        iconName="arrow-right"
        iconPosition="right"
        onClick={onContinue}
        status={continueBusy ? 'loading' : 'idle'}
        statusLabels={{ loading: 'Scoring…' }}
        loadingLabel="Scoring your quiz"
        className="w-full shrink-0 sm:w-auto"
      >
        {continueLabel}
      </Button>
    </section>
  );
}
