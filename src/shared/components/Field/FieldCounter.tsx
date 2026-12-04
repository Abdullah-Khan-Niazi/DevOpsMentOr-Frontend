import { cn } from '@/shared/utils';
import type { FieldCounterState } from './useFieldFeedback';

/**
 * `length / limit` counter. Neutral until 90% of the limit, warning near it, error over it.
 * A visually hidden live region announces only the warning and error states, never every keystroke.
 */
export function FieldCounter({ id, counter }: { id?: string; counter: FieldCounterState | null }) {
  if (!counter) return null;
  const { length, limit, state } = counter;
  const spoken =
    state === 'over'
      ? `${length - limit} ${length - limit === 1 ? 'character' : 'characters'} too many`
      : state === 'warn'
        ? `${limit - length} ${limit - length === 1 ? 'character' : 'characters'} left`
        : '';
  return (
    <>
      <span
        id={id}
        className={cn(
          'field-counter',
          state === 'warn' && 'field-counter--warn',
          state === 'over' && 'field-counter--over',
        )}
      >
        {length} / {limit}
      </span>
      <span className="sr-only" aria-live="polite">
        {spoken}
      </span>
    </>
  );
}
