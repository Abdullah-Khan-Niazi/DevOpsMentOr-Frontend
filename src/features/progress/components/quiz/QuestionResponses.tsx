import {
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import type {
  LearnerQuizQuestionDto,
  QuizAnswerResponse,
  QuizCorrectAnswerDto,
} from '@/features/progress/types';
import { Icon } from '@/shared/components/Icon';
import { Input } from '@/shared/components/Input';
import { cn } from '@/shared/utils';

/** How a question is answered. `check` is a terminal question graded by the lab check (no editor). */
export type QuizResponseKind = 'choice' | 'multi' | 'text' | 'ordering' | 'buckets' | 'check';

/** Local, not-yet-submitted answer state of one question. Converted by `toResponse`. */
export type QuizAnswerDraft =
  | { kind: 'choice'; answerId: number | null }
  | { kind: 'multi'; answerIds: number[] }
  | { kind: 'text'; text: string }
  | { kind: 'ordering'; answerIds: number[] }
  | { kind: 'buckets'; placements: Record<number, number> }
  | { kind: 'check' };

/** Verdict of an already submitted answer; colours the learner's own selection. */
export type QuizOutcome = 'correct' | 'incorrect';

export interface QuizResponseProps {
  question: LearnerQuizQuestionDto;
  value: QuizAnswerDraft;
  onChange: (next: QuizAnswerDraft) => void;
  disabled: boolean;
  /** Set once the question was answered, so the learner's selection shows the verdict. */
  outcome?: QuizOutcome | null;
  /** Correct answer of a submitted question (bucket sort marks each card with it). */
  correct?: QuizCorrectAnswerDto;
}

const TEXT_MAX_LENGTH = 500;

/** Response editor for a question; null when the type has no editor this build understands. */
export function responseKindOf(question: LearnerQuizQuestionDto): QuizResponseKind | null {
  switch (question.questionType) {
    case 'multiple_choice':
    case 'true_false':
      return 'choice';
    case 'multiple_select':
      return 'multi';
    case 'fill_blank':
      return 'text';
    case 'ordering':
      return 'ordering';
    case 'bucket_sort':
      return 'buckets';
    case 'terminal':
      if (question.terminal?.mode === 'check') return 'check';
      if (question.terminal?.answerFormat === 'choice') return 'choice';
      if (question.terminal?.answerFormat === 'text') return 'text';
      return null;
    default:
      return null;
  }
}

/** Empty draft for a response kind. */
export function emptyDraft(kind: QuizResponseKind): QuizAnswerDraft {
  switch (kind) {
    case 'choice':
      return { kind, answerId: null };
    case 'multi':
      return { kind, answerIds: [] };
    case 'text':
      return { kind, text: '' };
    case 'ordering':
      return { kind, answerIds: [] };
    case 'buckets':
      return { kind, placements: {} };
    case 'check':
      return { kind };
  }
}

/** Ordering as the learner sees it: chosen ids first, then any option not chosen yet in server order. */
function orderedIds(question: LearnerQuizQuestionDto, draft: QuizAnswerDraft): number[] {
  const serverOrder = question.options.map((option) => option.answerId);
  if (draft.kind !== 'ordering') return serverOrder;
  const valid = new Set(serverOrder);
  const chosen = [...new Set(draft.answerIds)].filter((id) => valid.has(id));
  const missing = serverOrder.filter((id) => !chosen.includes(id));
  return [...chosen, ...missing];
}

/**
 * The draft that shows an already submitted response, so a locked question displays the learner's
 * pick from the server (a reload or a new tab included). Null when the response does not fit the
 * question's response kind.
 */
export function draftFromResponse(
  question: LearnerQuizQuestionDto,
  response: QuizAnswerResponse | null,
): QuizAnswerDraft | null {
  const kind = responseKindOf(question);
  if (response === null || kind === null) return null;
  switch (response.type) {
    case 'choice':
      return kind === 'choice' ? { kind, answerId: response.answerId } : null;
    case 'multi':
      return kind === 'multi' ? { kind, answerIds: response.answerIds } : null;
    case 'text':
      return kind === 'text' ? { kind, text: response.text } : null;
    case 'ordering':
      return kind === 'ordering' ? { kind, answerIds: response.answerIds } : null;
    case 'buckets':
      return kind === 'buckets'
        ? {
            kind,
            placements: Object.fromEntries(
              response.placements.map((placement) => [placement.answerId, placement.bucket]),
            ),
          }
        : null;
    case 'terminal_check':
      return kind === 'check' ? { kind } : null;
  }
}

/**
 * Converts a draft into the `submitQuizAnswerSchema` response body. Returns null while the
 * answer is incomplete, so the page can keep Submit disabled.
 */
export function toResponse(
  question: LearnerQuizQuestionDto,
  draft: QuizAnswerDraft,
): QuizAnswerResponse | null {
  const kind = responseKindOf(question);
  if (kind === null || draft.kind !== kind) return null;
  switch (draft.kind) {
    case 'choice':
      return draft.answerId === null ? null : { type: 'choice', answerId: draft.answerId };
    case 'multi':
      return draft.answerIds.length > 0 ? { type: 'multi', answerIds: draft.answerIds } : null;
    case 'text': {
      const text = draft.text.trim();
      return text.length > 0 && text.length <= TEXT_MAX_LENGTH ? { type: 'text', text } : null;
    }
    case 'ordering': {
      const answerIds = orderedIds(question, draft);
      return answerIds.length >= 2 ? { type: 'ordering', answerIds } : null;
    }
    case 'buckets': {
      const placements: Array<{ answerId: number; bucket: number }> = [];
      for (const option of question.options) {
        const bucket = draft.placements[option.answerId];
        if (bucket === undefined) return null;
        placements.push({ answerId: option.answerId, bucket });
      }
      return placements.length > 0 ? { type: 'buckets', placements } : null;
    }
    case 'check':
      return { type: 'terminal_check' };
  }
}

/** Number keys 1-9 pick options unless the learner is typing into a text field or the terminal. */
function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target instanceof HTMLInputElement) {
    return target.type !== 'radio' && target.type !== 'checkbox';
  }
  return target.isContentEditable || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT';
}

const OPTION_KEY_LIMIT = 26;

/** Letter shown for the option at `index` (A to Z). */
function optionKey(index: number): string {
  return String.fromCharCode(65 + index);
}

/** Option position a key press stands for: 1-9 or A-Z. -1 for any other key. */
function optionIndexOfKey(key: string): number {
  if (/^[1-9]$/.test(key)) return Number(key) - 1;
  if (/^[a-zA-Z]$/.test(key)) return key.toUpperCase().charCodeAt(0) - 65;
  return -1;
}

/** One large selectable answer row: hover, focus, selected, disabled and verdict states. */
const OPTION_ROW_CLASS = cn(
  'state-layer flex min-h-14 items-center gap-4 rounded-lg border px-5 py-3.5 text-start text-lg text-card-foreground',
  'transition-[border-color,opacity] duration-(--duration-fast)',
  'has-[:focus-visible]:[box-shadow:var(--focus-ring)]',
);

function optionRowState(checked: boolean, disabled: boolean, outcome: QuizOutcome | null): string {
  if (checked && outcome === 'correct') return 'border-check-success font-semibold';
  if (checked && outcome === 'incorrect') return 'border-signal font-semibold';
  if (checked) return 'border-ink font-semibold';
  return cn('border-border', disabled && 'opacity-60');
}

/** Icon of an option row; the verdict icon replaces the selection icon after submitting. */
function optionIcon(
  checked: boolean,
  outcome: QuizOutcome | null,
  multiple = false,
): {
  name: 'check-circle' | 'x-circle' | 'circle' | 'check-box' | 'check-box-blank';
  className: string;
} {
  if (checked && outcome === 'correct')
    return {
      name: 'check-circle',
      className: 'text-check-success [--accent-icon:var(--accent-success)]',
    };
  if (checked && outcome === 'incorrect')
    return { name: 'x-circle', className: 'text-signal [--accent-icon:var(--accent-signal)]' };
  // Square glyphs for checkboxes (`multiple_select`), round for radios: the shape says which it is.
  if (multiple) {
    return checked
      ? { name: 'check-box', className: 'text-ink' }
      : { name: 'check-box-blank', className: 'text-text-tertiary' };
  }
  return checked
    ? { name: 'check-circle', className: 'text-ink' }
    : { name: 'circle', className: 'text-text-tertiary' };
}

/**
 * `multiple_choice`, `true_false` and terminal choice. Native radio inputs with large rows. Keys:
 * 1-9 or A-Z pick an option, the arrow keys move the selection (Enter submits in the runner).
 */
export function ChoiceResponse({
  question,
  value,
  onChange,
  disabled,
  outcome = null,
}: QuizResponseProps) {
  const groupName = useId();
  const selected = value.kind === 'choice' ? value.answerId : null;

  useEffect(() => {
    if (disabled) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTypingTarget(event.target)) return;
      const options = question.options;
      const radio = event.target instanceof HTMLInputElement && event.target.type === 'radio';
      if (event.key.startsWith('Arrow')) {
        // A focused radio moves itself; elsewhere the arrows walk the options.
        if (radio || options.length === 0) return;
        const forward = event.key === 'ArrowDown' || event.key === 'ArrowRight';
        const backward = event.key === 'ArrowUp' || event.key === 'ArrowLeft';
        if (!forward && !backward) return;
        const current = options.findIndex((option) => option.answerId === selected);
        const next = forward ? Math.min(current + 1, options.length - 1) : Math.max(current - 1, 0);
        event.preventDefault();
        onChange({ kind: 'choice', answerId: options[next].answerId });
        return;
      }
      if (event.target instanceof HTMLElement && event.target.closest('button, a')) return;
      const position = optionIndexOfKey(event.key);
      const option = position >= 0 ? options[position] : undefined;
      if (!option) return;
      event.preventDefault();
      onChange({ kind: 'choice', answerId: option.answerId });
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, question.options, selected, onChange]);

  // True or false: two large rows side by side.
  const sideBySide = question.questionType === 'true_false' && question.options.length === 2;

  return (
    <fieldset
      className={cn(sideBySide ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : 'flex flex-col gap-3')}
      disabled={disabled}
    >
      <legend className="sr-only">
        Choose one answer. Press a letter or number to pick an option.
      </legend>
      {question.options.map((option, index) => {
        const checked = selected === option.answerId;
        const icon = optionIcon(checked, checked ? outcome : null);
        return (
          <label
            key={option.answerId}
            data-selected={checked ? 'true' : undefined}
            aria-disabled={disabled || undefined}
            className={cn(
              OPTION_ROW_CLASS,
              optionRowState(checked, disabled, outcome),
              disabled ? 'cursor-default' : 'cursor-pointer',
            )}
          >
            <input
              type="radio"
              name={groupName}
              value={option.answerId}
              checked={checked}
              onChange={() => onChange({ kind: 'choice', answerId: option.answerId })}
              className="sr-only"
            />
            <Icon
              name={icon.name}
              size={24}
              selected={checked}
              className={cn('shrink-0', icon.className)}
            />
            <span className="min-w-0 flex-1">{option.answerText}</span>
            {index < OPTION_KEY_LIMIT && !disabled ? (
              <span aria-hidden="true" className="text-sm tabular-nums text-text-tertiary">
                {optionKey(index)}
              </span>
            ) : null}
          </label>
        );
      })}
    </fieldset>
  );
}

/**
 * `multiple_select`: one native checkbox per option; at least one must be chosen to submit.
 * Keys: 1-9 or A-Z toggle an option, the up and down arrows move between rows.
 */
export function MultiResponse({
  question,
  value,
  onChange,
  disabled,
  outcome = null,
}: QuizResponseProps) {
  const selected = value.kind === 'multi' ? value.answerIds : [];
  const groupRef = useRef<HTMLFieldSetElement>(null);

  const toggle = (answerId: number) => {
    const next = selected.includes(answerId)
      ? selected.filter((id) => id !== answerId)
      : [...selected, answerId];
    onChange({ kind: 'multi', answerIds: next });
  };

  useEffect(() => {
    if (disabled) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const boxes = Array.from(
          groupRef.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]') ?? [],
        );
        if (boxes.length === 0) return;
        const current = boxes.findIndex((box) => box === document.activeElement);
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const next = current < 0 ? (step === 1 ? 0 : boxes.length - 1) : current + step;
        event.preventDefault();
        boxes[Math.min(Math.max(next, 0), boxes.length - 1)]?.focus();
        return;
      }
      if (event.target instanceof HTMLElement && event.target.closest('button, a')) return;
      const position = optionIndexOfKey(event.key);
      const option = position >= 0 ? question.options[position] : undefined;
      if (!option) return;
      event.preventDefault();
      const next = selected.includes(option.answerId)
        ? selected.filter((id) => id !== option.answerId)
        : [...selected, option.answerId];
      onChange({ kind: 'multi', answerIds: next });
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, question.options, selected, onChange]);

  return (
    <fieldset ref={groupRef} className="flex flex-col gap-3" disabled={disabled}>
      <legend className="sr-only">
        Select all answers that apply. Press a letter or number to toggle an option.
      </legend>
      {question.options.map((option, index) => {
        const checked = selected.includes(option.answerId);
        const icon = optionIcon(checked, checked ? outcome : null, true);
        return (
          <label
            key={option.answerId}
            data-selected={checked ? 'true' : undefined}
            aria-disabled={disabled || undefined}
            className={cn(
              OPTION_ROW_CLASS,
              optionRowState(checked, disabled, outcome),
              disabled ? 'cursor-default' : 'cursor-pointer',
            )}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => toggle(option.answerId)}
              className="sr-only"
            />
            <Icon
              name={icon.name}
              size={24}
              selected={checked}
              className={cn('shrink-0', icon.className)}
            />
            <span className="min-w-0 flex-1">{option.answerText}</span>
            {index < OPTION_KEY_LIMIT && !disabled ? (
              <span aria-hidden="true" className="text-sm tabular-nums text-text-tertiary">
                {optionKey(index)}
              </span>
            ) : null}
          </label>
        );
      })}
    </fieldset>
  );
}

/** `fill_blank` and terminal text: one short text answer (1 to 500 characters). */
export function TextResponse({ value, onChange, disabled }: QuizResponseProps) {
  const text = value.kind === 'text' ? value.text : '';
  return (
    <Input
      aria-label="Your answer"
      placeholder="Type your answer"
      value={text}
      maxLength={TEXT_MAX_LENGTH}
      autoComplete="off"
      spellCheck={false}
      disabled={disabled}
      autoFocus={!disabled}
      onChange={(event) => onChange({ kind: 'text', text: event.target.value })}
    />
  );
}

/**
 * `ordering`: a keyboard reorder list. Focus an item and press Alt with Up or Down to move it;
 * items can also be dragged. Moves are announced to screen readers.
 */
export function OrderingResponse({ question, value, onChange, disabled }: QuizResponseProps) {
  const hintId = useId();
  const ids = orderedIds(question, value);
  const labelById = new Map(question.options.map((option) => [option.answerId, option.answerText]));
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);
  const pendingFocus = useRef<number | null>(null);
  const dragFrom = useRef<number | null>(null);
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (pendingFocus.current === null) return;
    itemRefs.current[pendingFocus.current]?.focus();
    pendingFocus.current = null;
  });

  function move(from: number, to: number) {
    if (disabled || from === to || to < 0 || to >= ids.length) return;
    const next = [...ids];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    pendingFocus.current = to;
    onChange({ kind: 'ordering', answerIds: next });
    setAnnouncement(
      `${labelById.get(moved) ?? 'Item'} moved to position ${to + 1} of ${ids.length}.`,
    );
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLLIElement>, index: number) {
    if (!event.altKey || disabled) return;
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      move(index, index - 1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      move(index, index + 1);
    }
  }

  function handleDragStart(event: ReactDragEvent<HTMLLIElement>, index: number) {
    if (disabled) {
      event.preventDefault();
      return;
    }
    dragFrom.current = index;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
  }

  function handleDrop(event: ReactDragEvent<HTMLLIElement>, index: number) {
    event.preventDefault();
    const from = dragFrom.current;
    dragFrom.current = null;
    if (from !== null) move(from, index);
  }

  return (
    <div className="flex flex-col gap-2">
      <p id={hintId} className="text-xs text-text-tertiary">
        Put the items in order. Focus an item and press Alt with the up or down arrow, or drag it.
      </p>
      <ol
        aria-describedby={hintId}
        aria-label="Items in your order"
        className="flex flex-col gap-3"
      >
        {ids.map((answerId, index) => {
          const label = labelById.get(answerId);
          if (label === undefined) return null;
          return (
            <li
              key={answerId}
              ref={(node) => {
                itemRefs.current[index] = node;
              }}
              tabIndex={disabled ? -1 : 0}
              draggable={!disabled}
              onKeyDown={(event) => handleKeyDown(event, index)}
              onDragStart={(event) => handleDragStart(event, index)}
              onDragOver={(event) => {
                if (dragFrom.current !== null) event.preventDefault();
              }}
              onDrop={(event) => handleDrop(event, index)}
              onDragEnd={() => {
                dragFrom.current = null;
              }}
              className={cn(
                'flex min-h-14 items-center gap-4 rounded-lg border border-border px-5 py-3 text-card-foreground transition-colors has-[:focus-visible]:[box-shadow:var(--focus-ring)] focus-visible:[box-shadow:var(--focus-ring)]',
                !disabled && 'state-layer cursor-grab',
                disabled && 'opacity-60',
              )}
            >
              <Icon name="drag" size={18} className="shrink-0 text-text-tertiary" />
              <span className="w-4 shrink-0 text-xs tabular-nums text-text-tertiary">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 text-lg">{label}</span>
            </li>
          );
        })}
      </ol>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}
