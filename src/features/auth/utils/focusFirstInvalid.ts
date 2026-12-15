import type { FieldErrors, FieldValues, Path, UseFormSetFocus } from 'react-hook-form';

/**
 * Use with `useForm({ shouldFocusError: false })` and `handleSubmit(onValid, focusFirstInvalid(setFocus))`.
 *
 * react-hook-form focuses the first invalid field before the error has rendered, which makes the
 * field's "do not punish while typing" rule hold the message back. Focusing one tick later, after
 * the message is on screen, keeps keyboard focus on the first problem and shows every message.
 */
export function focusFirstInvalid<T extends FieldValues>(setFocus: UseFormSetFocus<T>) {
  return (errors: FieldErrors<T>) => {
    const first = Object.keys(errors)[0];
    if (!first) return;
    window.setTimeout(() => setFocus(first as Path<T>), 0);
  };
}
