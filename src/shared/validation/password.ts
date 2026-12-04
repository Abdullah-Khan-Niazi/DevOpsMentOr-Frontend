import { plural } from './utils';

export interface PasswordPolicy {
  /** Default 8 (matches the backend). */
  minLength?: number;
  /** Default 72 (bcrypt limit used by the backend). */
  maxLength?: number;
  requireNumber?: boolean;
  requireUppercase?: boolean;
  requireLowercase?: boolean;
  requireSymbol?: boolean;
}

/** What the backend enforces today: 8 to 72 characters. */
export const DEFAULT_PASSWORD_POLICY: Required<Pick<PasswordPolicy, 'minLength' | 'maxLength'>> &
  PasswordPolicy = { minLength: 8, maxLength: 72 };

/** Stricter policy for new passwords when the product wants it. */
export const STRONG_PASSWORD_POLICY: PasswordPolicy = {
  minLength: 8,
  maxLength: 72,
  requireNumber: true,
  requireUppercase: true,
  requireLowercase: true,
};

export interface PasswordRuleResult {
  id: 'length' | 'max' | 'number' | 'uppercase' | 'lowercase' | 'symbol';
  /** Static description, shown when the rule is met ("8 or more characters"). */
  label: string;
  met: boolean;
  /** What to do next, shown while unmet ("Add 2 more characters"). */
  message: string;
}

/** Every rule of `policy` with its met state and fix-oriented message, in display order. */
export function evaluatePasswordRules(
  value: string,
  policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY,
): PasswordRuleResult[] {
  const min = policy.minLength ?? DEFAULT_PASSWORD_POLICY.minLength;
  const max = policy.maxLength ?? DEFAULT_PASSWORD_POLICY.maxLength;
  const length = value.length;
  const rules: PasswordRuleResult[] = [];

  rules.push({
    id: 'length',
    label: `${min} or more characters`,
    met: length >= min,
    message:
      length === 0
        ? `Use at least ${min} characters`
        : `Add ${plural(min - length, 'more character')}`,
  });
  if (length > max) {
    rules.push({
      id: 'max',
      label: `${max} characters at most`,
      met: false,
      message: `Remove ${plural(length - max, 'character')} (${max} at most)`,
    });
  }
  if (policy.requireNumber) {
    rules.push({
      id: 'number',
      label: 'A number',
      met: /\d/.test(value),
      message: 'Add a number',
    });
  }
  if (policy.requireUppercase) {
    rules.push({
      id: 'uppercase',
      label: 'An uppercase letter',
      met: /\p{Lu}/u.test(value),
      message: 'Add an uppercase letter',
    });
  }
  if (policy.requireLowercase) {
    rules.push({
      id: 'lowercase',
      label: 'A lowercase letter',
      met: /\p{Ll}/u.test(value),
      message: 'Add a lowercase letter',
    });
  }
  if (policy.requireSymbol) {
    rules.push({
      id: 'symbol',
      label: 'A symbol',
      met: /[^\p{L}\p{N}\s]/u.test(value),
      message: 'Add a symbol, like ! or #',
    });
  }
  return rules;
}

/** The unmet rules only, as messages: `["Add 2 more characters", "Add a number"]`. */
export function passwordIssues(
  value: string,
  policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY,
): string[] {
  return evaluatePasswordRules(value, policy)
    .filter((rule) => !rule.met)
    .map((rule) => rule.message);
}
