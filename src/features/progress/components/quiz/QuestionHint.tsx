import { useRevealHint } from '@/features/progress/hooks/useQuiz';
import type { LearnerQuizQuestionDto } from '@/features/progress/types';
import { Button } from '@/shared/components/Button';
import { Icon } from '@/shared/components/Icon';
import { Markdown } from '@/shared/components/Markdown';
import { getErrorMessage } from '@/shared/services';

export interface QuestionHintProps {
  attemptId: number;
  question: LearnerQuizQuestionDto;
}

/**
 * Optional hint of a question. The cost is shown before the learner clicks; the hint text only
 * arrives from the server once revealed (and stays revealed for the attempt). Answered questions
 * show a revealed hint but no longer offer one.
 */
export function QuestionHint({ attemptId, question }: QuestionHintProps) {
  const reveal = useRevealHint(attemptId);
  const hint = question.hint;
  if (hint === null) return null;

  if (hint.text !== null) {
    return (
      <div
        role="note"
        aria-label="Hint"
        className="flex gap-3 rounded-lg border border-border bg-card px-4 py-3"
      >
        <Icon name="hint" size={22} selected className="mt-0.5 shrink-0 text-ink" />
        <div className="min-w-0 flex-1">
          <Markdown variant="compact">{hint.text}</Markdown>
        </div>
      </div>
    );
  }
  if (question.response !== null) return null;

  const buttonLabel = hint.cost > 0 ? `Take Hint (-${hint.cost} XP)` : 'Take Hint (free)';
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          iconName="hint"
          onClick={() => reveal.mutate(question.questionId)}
          status={reveal.isPending ? 'loading' : reveal.isError ? 'error' : 'idle'}
          statusLabels={{ loading: 'Getting hint…', error: "Couldn't get hint" }}
          loadingLabel="Getting your hint"
        >
          {buttonLabel}
        </Button>
      </div>
      {reveal.isError ? (
        <p role="alert" className="text-sm text-signal">
          {getErrorMessage(reveal.error)}
        </p>
      ) : null}
    </div>
  );
}
