import { useRef, type KeyboardEvent } from 'react';
import { Truncate } from '@/shared/components';
import type { LearnerQuizQuestionDto } from '@/features/progress/types';
import { Icon } from '@/shared/components/Icon';
import { cn } from '@/shared/utils';
import { questionPreview } from './questionPreview';

export interface QuestionRailProps {
  questions: ReadonlyArray<LearnerQuizQuestionDto>;
  currentIndex: number;
  onSelect: (index: number) => void;
  /** Whether the learner may open this question: answered ones, the current one and the next open one. */
  canOpen: (index: number) => boolean;
}

/**
 * Compact quiz outline: number, verdict icon and a one-line preview per question. The current
 * question is ink at weight 600 with `aria-current="step"`; questions the learner has not reached
 * are disabled (no jumping ahead). Arrow keys, Home and End move between reachable questions.
 */
export function QuestionRail({ questions, currentIndex, onSelect, canOpen }: QuestionRailProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const last = questions.length - 1;

  function go(index: number) {
    onSelect(index);
    buttonRefs.current[index]?.focus();
  }

  /** Nearest reachable question from `from` in `step` direction; -1 when there is none. */
  function reachable(from: number, step: 1 | -1): number {
    for (let i = from + step; i >= 0 && i <= last; i += step) {
      if (canOpen(i)) return i;
    }
    return -1;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    let next: number;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        next = reachable(currentIndex, 1);
        break;
      case 'ArrowUp':
      case 'ArrowLeft':
        next = reachable(currentIndex, -1);
        break;
      case 'Home':
        next = canOpen(0) ? 0 : -1;
        break;
      case 'End':
        next = reachable(last + 1, -1);
        break;
      default:
        return;
    }
    event.preventDefault();
    if (next !== currentIndex && next >= 0) go(next);
  }

  return (
    <nav aria-label="Quiz outline" onKeyDown={handleKeyDown}>
      <ol className="flex flex-col gap-1">
        {questions.map((question, index) => {
          const current = index === currentIndex;
          const answered = question.response;
          const open = canOpen(index);
          const status = answered
            ? answered.isCorrect
              ? ', answered correctly'
              : ', answered incorrectly'
            : open
              ? ''
              : ', not reached yet';
          return (
            <li key={question.questionId}>
              <button
                ref={(node) => {
                  buttonRefs.current[index] = node;
                }}
                type="button"
                aria-label={`Question ${index + 1}${status}`}
                aria-current={current ? 'step' : undefined}
                disabled={!open}
                tabIndex={current ? 0 : -1}
                onClick={() => onSelect(index)}
                className={cn(
                  'state-layer flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-start text-sm transition-opacity',
                  open ? 'cursor-pointer' : 'cursor-not-allowed opacity-50',
                  current ? 'font-semibold text-ink' : 'font-normal text-text-secondary',
                )}
              >
                <span className="w-5 shrink-0 tabular-nums">{index + 1}</span>
                <Truncate className="min-w-0 flex-1">
                  {questionPreview(question.questionText)}
                </Truncate>
                {answered ? (
                  <Icon
                    name={answered.isCorrect ? 'check-circle' : 'x-circle'}
                    size={16}
                    className={cn(
                      'shrink-0',
                      answered.isCorrect
                        ? 'text-check-success [--accent-icon:var(--accent-success)]'
                        : 'text-signal [--accent-icon:var(--accent-signal)]',
                    )}
                  />
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
