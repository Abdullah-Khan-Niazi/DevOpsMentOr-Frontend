import { useMemo, type Ref, type TextareaHTMLAttributes } from 'react';
import { cn, mergeRefs } from '@/shared/utils';
import { FieldCounter } from './FieldCounter';
import { FieldError } from './FieldError';
import { FieldHint } from './FieldHint';
import { FieldLabel } from './FieldLabel';
import { FieldSuccess } from './FieldSuccess';
import { useFieldFeedback } from './useFieldFeedback';

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  /** Error message from the form library or the server. Wins over `validate`. */
  error?: string;
  hint?: string;
  /** Local validation: on blur first, then live on every change once touched. */
  validate?: (value: string) => string | null | undefined;
  /** Monospace (commands, code, markdown source). */
  mono?: boolean;
  /** Shows `length / limit` next to the label (limit = `softMaxLength ?? maxLength`). */
  showCount?: boolean;
  /** Counted and reported ("3 characters too many") but not enforced natively. */
  softMaxLength?: number;
  /** Subtle check when an invalid field becomes valid (default true). */
  showSuccess?: boolean;
  ref?: Ref<HTMLTextAreaElement>;
}

export function Textarea({
  label,
  error,
  hint,
  validate,
  mono = false,
  showCount = false,
  softMaxLength,
  showSuccess = true,
  className,
  id,
  ref,
  onBlur,
  onChange,
  ...props
}: TextareaProps) {
  const { attachControl, attachShake, ...field } = useFieldFeedback<HTMLTextAreaElement>({
    id,
    name: props.name,
    error,
    hint,
    validate,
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
    <div className="input-root">
      <FieldLabel
        htmlFor={field.fieldId}
        label={label}
        required={props.required}
        aside={<FieldCounter id={field.counterId} counter={field.counter} />}
      />
      <div ref={attachShake} className="field-control" data-success={field.recovered || undefined}>
        <textarea
          {...props}
          ref={setControl}
          id={field.fieldId}
          className={cn(
            'input-field field-textarea',
            mono && 'field-textarea--mono',
            field.invalid && 'input-field--error',
            className,
          )}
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
