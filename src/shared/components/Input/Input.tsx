import { useMemo, type InputHTMLAttributes, type Ref } from 'react';
import { FieldCounter } from '@/shared/components/Field/FieldCounter';
import { FieldError } from '@/shared/components/Field/FieldError';
import { FieldHint } from '@/shared/components/Field/FieldHint';
import { FieldLabel } from '@/shared/components/Field/FieldLabel';
import { FieldSuccess } from '@/shared/components/Field/FieldSuccess';
import { useFieldFeedback, type FieldValidator } from '@/shared/components/Field/useFieldFeedback';
import { cn, mergeRefs } from '@/shared/utils';
import './Input.css';

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  /** `sm` is 32px tall to sit in toolbars next to SearchInput and Select `size="sm"`. */
  size?: 'sm' | 'md';
  /** Error message from the form library or the server. Wins over `validate`. */
  error?: string;
  /** Short field hint (format, limits). Replaced by the error message while invalid. */
  hint?: string;
  /**
   * Local validation: runs on blur, then on every change once the field was touched, so an error
   * clears the moment it is fixed. Use `precise.validator(precise.email())` for exact messages.
   */
  validate?: (value: string) => string | null | undefined;
  /** Shows `length / limit` next to the label (limit = `softMaxLength ?? maxLength`). */
  showCount?: boolean;
  /** Character limit that is counted and reported as "3 characters too many" but not enforced natively. */
  softMaxLength?: number;
  /** Subtle check when an invalid field becomes valid (default true). */
  showSuccess?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function Input({
  label,
  error,
  hint,
  validate,
  showCount,
  softMaxLength,
  showSuccess = true,
  size = 'md',
  className,
  id,
  ref,
  onBlur,
  onChange,
  ...props
}: InputProps) {
  const { attachControl, attachShake, ...field } = useFieldFeedback<HTMLInputElement>({
    id,
    name: props.name,
    error,
    hint,
    validate: validate as FieldValidator | undefined,
    value: props.value,
    defaultValue: props.defaultValue,
    maxLength: props.maxLength,
    softMaxLength,
    showCount,
    onBlur,
    onChange,
  });
  const setControl = useMemo(() => mergeRefs(ref, attachControl), [ref, attachControl]);
  const describedBy =
    [props['aria-describedby'], field.describedBy].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('input-root', size === 'sm' && 'input-root--sm')}>
      <FieldLabel
        htmlFor={field.fieldId}
        label={label}
        required={props.required}
        aside={<FieldCounter id={field.counterId} counter={field.counter} />}
      />
      <div ref={attachShake} className="field-control" data-success={field.recovered || undefined}>
        <input
          {...props}
          ref={setControl}
          id={field.fieldId}
          className={cn('input-field', field.invalid && 'input-field--error', className)}
          aria-invalid={field.invalid || undefined}
          aria-errormessage={field.invalid ? field.errorId : undefined}
          aria-describedby={describedBy}
          onBlur={field.handleBlur}
          onChange={field.handleChange}
        />
        <FieldSuccess show={showSuccess && field.recovered} />
      </div>
      <FieldError id={field.errorId} message={field.message} />
      <FieldHint id={field.hintId}>{field.message ? null : hint}</FieldHint>
    </div>
  );
}
