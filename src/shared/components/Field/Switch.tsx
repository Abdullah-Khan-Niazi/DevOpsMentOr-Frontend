import { useId, type ButtonHTMLAttributes, type Ref } from 'react';
import { StatusIcon } from '@/shared/components/StatusIcon';
import { useStatusDisplay, type ActionStatus } from '@/shared/hooks/useStatusDisplay';
import { cn } from '@/shared/utils';
import { FieldError } from './FieldError';
import './Field.css';

export interface SwitchProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'onChange' | 'children' | 'value'
> {
  checked: boolean;
  onCheckedChange: (next: boolean) => void;
  /** Visible label; when omitted, pass `aria-label`. */
  label?: string;
  /** Hide the visible label but keep it as the accessible name. */
  hideLabel?: boolean;
  isLoading?: boolean;
  /** Transient state of the save: the thumb shows a loader (>= 300ms), a drawn check or a cross. Wins over `isLoading`. */
  status?: ActionStatus;
  /** Announced (screen readers only) while `isLoading`. */
  loadingLabel?: string;
  error?: string;
  size?: 'sm' | 'md';
  ref?: Ref<HTMLButtonElement>;
}

/** `role="switch"` toggle with a spring thumb (replaces bespoke publish toggles). */
export function Switch({
  checked,
  onCheckedChange,
  label,
  hideLabel = false,
  isLoading = false,
  status,
  loadingLabel = 'Saving…',
  error,
  size = 'md',
  disabled,
  className,
  id,
  ref,
  ...props
}: SwitchProps) {
  const generatedId = useId();
  const switchId = id ?? generatedId;
  const labelId = `${switchId}-label`;
  const errorId = `${switchId}-error`;
  const display = useStatusDisplay(status ?? (isLoading ? 'loading' : 'idle'));
  const busy = display === 'loading';
  const inactive = disabled || busy;

  return (
    <div className={cn('inline-flex flex-col gap-1', className)}>
      <span
        className={cn(
          'field-switch',
          size === 'sm' && 'field-switch--sm',
          inactive && 'field-switch--disabled',
        )}
      >
        <button
          ref={ref}
          id={switchId}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-labelledby={label ? labelId : undefined}
          aria-busy={busy || undefined}
          aria-disabled={busy || undefined}
          data-status={display === 'idle' ? undefined : display}
          aria-invalid={Boolean(error) || undefined}
          aria-errormessage={error ? errorId : undefined}
          disabled={disabled}
          className="field-switch__track"
          {...props}
          // Busy keeps focus (aria-disabled, not disabled) and ignores the toggle.
          onClick={() => {
            if (!busy) onCheckedChange(!checked);
          }}
        >
          <span className="field-switch__thumb" aria-hidden="true">
            {display !== 'idle' ? (
              <StatusIcon status={display} className="field-switch__status" />
            ) : null}
          </span>
        </button>
        {label ? (
          <span
            id={labelId}
            className={cn('field-switch__label', hideLabel && 'sr-only')}
            onClick={() => {
              if (!inactive) onCheckedChange(!checked);
            }}
          >
            {label}
          </span>
        ) : null}
        <span className="sr-only" role="status" aria-live="polite">
          {busy ? loadingLabel : ''}
        </span>
      </span>
      <FieldError id={errorId} message={error} />
    </div>
  );
}
