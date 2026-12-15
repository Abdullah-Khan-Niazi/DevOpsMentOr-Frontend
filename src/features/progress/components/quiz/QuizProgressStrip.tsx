import type { LearnerQuizQuestionDto } from '@/features/progress/types';
import { cn } from '@/shared/utils';

export interface QuizProgressStripProps {
  questions: ReadonlyArray<LearnerQuizQuestionDto>;
  currentIndex: number;
  onSelect: (index: number) => void;
  /** Whether the learner may open this question: answered ones, the current one and the next open one. */
  canOpen: (index: number) => boolean;
}

/**
 * One segment per question: open, current, correct or incorrect (tokens only). Only answered
 * questions and the current one are clickable, so there is no jumping ahead to unanswered ones.
 */
export function QuizProgressStrip({
  questions,
  currentIndex,
  onSelect,
  canOpen,
}: QuizProgressStripProps) {
  return (
    <ol aria-label="Quiz progress" className="flex w-full items-center gap-1.5">
      {questions.map((question, index) => {
        const current = index === currentIndex;
        const answered = question.response;
        const open = canOpen(index);
        const label = `Question ${index + 1}${
          answered ? (answered.isCorrect ? ', answered correctly' : ', answered incorrectly') : ''
        }`;
        return (
          <li key={question.questionId} className="min-w-0 flex-1">
            <button
              type="button"
              aria-label={label}
              aria-current={current ? 'step' : undefined}
              disabled={!open}
              onClick={() => onSelect(index)}
              className={cn(
                'group flex h-6 w-full items-center rounded-sm',
                'focus-visible:[box-shadow:var(--focus-ring)]',
                open ? 'cursor-pointer' : 'cursor-not-allowed',
              )}
            >
              <span
                className={cn(
                  'block w-full rounded-full transition-[height,background-color,opacity] duration-(--duration-fast)',
                  current ? 'h-2.5' : 'h-1.5 group-enabled:group-hover:h-2.5',
                  answered
                    ? answered.isCorrect
                      ? 'bg-check-success'
                      : 'bg-signal'
                    : current
                      ? 'bg-ink'
                      : 'bg-border',
                  current && answered && 'ring-2 ring-ink ring-offset-2 ring-offset-background',
                  !open && 'opacity-60',
                )}
              />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
