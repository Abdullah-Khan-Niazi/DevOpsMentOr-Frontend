import { useMemo } from 'react';
import { Icon } from '@/shared/components/Icon';
import { cn } from '@/shared/utils';
import {
  DEFAULT_PASSWORD_POLICY,
  evaluatePasswordRules,
  type PasswordPolicy,
} from '@/shared/validation/password';
import './PasswordRules.css';

export interface PasswordRulesProps {
  /** The current password text (controlled value or `watch('password')`). */
  value: string;
  /** Which rules apply. Defaults to the backend policy (8 to 72 characters). */
  policy?: PasswordPolicy;
  className?: string;
}

/**
 * Live checklist for a new password. Each rule is stateful: unmet shows an open dot and the
 * exact fix ("Add 2 more characters"); met morphs the dot into a check and shows the rule.
 * A hidden live region announces how many rules are left, not every keystroke.
 *
 * ```tsx
 * <PasswordInput label="New password" {...register('password')} />
 * <PasswordRules value={watch('password') ?? ''} />
 * ```
 */
export function PasswordRules({
  value,
  policy = DEFAULT_PASSWORD_POLICY,
  className,
}: PasswordRulesProps) {
  const rules = useMemo(() => evaluatePasswordRules(value, policy), [value, policy]);
  const left = rules.filter((rule) => !rule.met).length;
  const pristine = value === '';

  return (
    <div className={cn('password-rules', className)}>
      <ul className="password-rules__list" aria-label="Password requirements">
        {rules.map((rule) => (
          <li
            key={rule.id}
            className="password-rules__item"
            data-met={rule.met ? 'true' : 'false'}
            data-pristine={pristine ? 'true' : undefined}
          >
            <span className="password-rules__mark" aria-hidden="true">
              <span className="password-rules__dot" />
              <Icon name="check" size={14} className="password-rules__check" />
            </span>
            <span className="password-rules__text">
              <span key={rule.met ? 'met' : 'unmet'} className="password-rules__copy">
                {rule.met ? rule.label : rule.message}
              </span>
              <span className="sr-only">{rule.met ? ', done' : ', not done'}</span>
            </span>
          </li>
        ))}
      </ul>
      <span className="sr-only" role="status" aria-live="polite">
        {pristine ? '' : left === 0 ? 'All password requirements met' : `${left} requirements left`}
      </span>
    </div>
  );
}
