import { useMemo, useState, type InputHTMLAttributes, type Ref } from 'react';
import { FieldCounter } from '@/shared/components/Field/FieldCounter';
import { FieldError } from '@/shared/components/Field/FieldError';
import { FieldHint } from '@/shared/components/Field/FieldHint';
import { FieldLabel } from '@/shared/components/Field/FieldLabel';
import { FieldSuccess } from '@/shared/components/Field/FieldSuccess';
import { useFieldFeedback } from '@/shared/components/Field/useFieldFeedback';
import { Icon } from '@/shared/components/Icon';
import { cn, mergeRefs } from '@/shared/utils';
import './PasswordInput.css';

export interface PasswordInputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  /** Error message from the form library or the server. Wins over `validate`. */
  error?: string;
  hint?: string;
  /** Local validation: on blur first, then live on every change once touched. */
  validate?: (value: string) => string | null | undefined;
  showCount?: boolean;
  softMaxLength?: number;
  /** Subtle check when an invalid field becomes valid (default true). */
  showSuccess?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function PasswordInput({
  label,
  error,
  hint,
  validate,
  showCount,
  softMaxLength,
  showSuccess = true,
  className,
  id,
  ref,
  onBlur,
  onChange,
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  const { attachControl, attachShake, ...field } = useFieldFeedback<HTMLInputElement>({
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
      <div ref={attachShake} className="pw-field" data-success={field.recovered || undefined}>
        <input
          {...props}
          ref={setControl}
          id={field.fieldId}
          className={cn(
            'input-field pw-field__input',
            field.invalid && 'input-field--error',
            className,
          )}
          type={visible ? 'text' : 'password'}
          aria-invalid={field.invalid || undefined}
          aria-errormessage={field.invalid ? field.errorId : undefined}
          aria-describedby={describedBy}
          onBlur={field.handleBlur}
          onChange={field.handleChange}
        />
        <FieldSuccess show={showSuccess && field.recovered} />
        <button
          type="button"
          className="pw-field__toggle state-layer"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
        >
          {/* Both glyphs stay mounted; the eye and the crossed eye morph (blur + scale crossfade). */}
          <span className="pw-field__eye" aria-hidden="true">
            <span className="pw-field__glyph pw-field__glyph--show">
              <Icon name="visibility" size={18} />
            </span>
            <span className="pw-field__glyph pw-field__glyph--hide">
              <Icon name="visibility-off" size={18} />
            </span>
          </span>
        </button>
      </div>
      <FieldError id={field.errorId} message={field.message} />
      <FieldHint id={field.hintId}>{field.message ? null : hint}</FieldHint>
    </div>
  );
}
