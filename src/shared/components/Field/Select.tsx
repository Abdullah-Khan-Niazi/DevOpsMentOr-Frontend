import { useMemo, type Ref, type SelectHTMLAttributes } from 'react';
import { Icon } from '@/shared/components/Icon';
import { cn, mergeRefs } from '@/shared/utils';
import { FieldError } from './FieldError';
import { FieldHint } from './FieldHint';
import { FieldLabel } from './FieldLabel';
import { FieldSuccess } from './FieldSuccess';
import { useFieldFeedback } from './useFieldFeedback';

export interface SelectOptionItem {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  label?: string;
  /** Error message from the form library or the server. Wins over `validate`. */
  error?: string;
  hint?: string;
  /** Local validation: runs on blur and on every change (a pick is a discrete choice). */
  validate?: (value: string) => string | null | undefined;
  /** Subtle check when an invalid field becomes valid (default true). */
  showSuccess?: boolean;
  /** Options; `children` may be used instead for custom `<option>` markup. */
  options?: ReadonlyArray<SelectOptionItem>;
  /** Leading empty option (for example "Select a course"). */
  placeholder?: string;
  size?: 'sm' | 'md';
  /** Shrink-wraps the select control for horizontal filter bars instead of stretching 100% width. */
  inline?: boolean;
  ref?: Ref<HTMLSelectElement>;
}

/** Native `<select>` (keyboard and mobile behavior kept) with a Material chevron. */
export function Select({
  label,
  error,
  hint,
  validate,
  showSuccess = true,
  options,
  placeholder,
  size = 'md',
  inline = false,
  className,
  id,
  children,
  ref,
  onBlur,
  onChange,
  ...props
}: SelectProps) {
  const { attachControl, attachShake, ...field } = useFieldFeedback<HTMLSelectElement>({
    id,
    name: props.name,
    error,
    hint,
    validate,
    validateTiming: 'always',
    onBlur,
    onChange,
  });
  const setControl = useMemo(() => mergeRefs(ref, attachControl), [ref, attachControl]);
  const describedBy =
    [props['aria-describedby'], field.describedBy].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('input-root', inline && 'input-root--inline')}>
      <FieldLabel htmlFor={field.fieldId} label={label} required={props.required} />
      <div
        ref={attachShake}
        className={cn('field-select', size === 'sm' && 'field-select--sm')}
        data-success={field.recovered || undefined}
      >
        <select
          {...props}
          ref={setControl}
          id={field.fieldId}
          className={cn('input-field', field.invalid && 'input-field--error', className)}
          aria-invalid={field.invalid || undefined}
          aria-errormessage={field.invalid ? field.errorId : undefined}
          aria-describedby={describedBy}
          onBlur={field.handleBlur}
          onChange={field.handleChange}
        >
          {placeholder !== undefined ? (
            <option value="" disabled={props.required}>
              {placeholder}
            </option>
          ) : null}
          {options?.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
          {children}
        </select>
        <FieldSuccess show={showSuccess && field.recovered} />
        <Icon name="chevron-down" size={18} className="field-select__chevron" disclosure />
      </div>
      <FieldError id={field.errorId} message={field.message} />
      <FieldHint id={field.hintId}>{field.message ? null : hint}</FieldHint>
    </div>
  );
}
