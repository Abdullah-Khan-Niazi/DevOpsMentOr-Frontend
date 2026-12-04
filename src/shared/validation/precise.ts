import { z } from 'zod';
import { emailIssue } from './email';
import { passwordIssues, DEFAULT_PASSWORD_POLICY, type PasswordPolicy } from './password';
import {
  lengthIssue,
  matchIssue,
  numberRangeIssue,
  requiredMessage,
  slugIssue,
  urlIssue,
  type LengthOptions,
  type NumberRangeOptions,
  type SlugOptions,
  type UrlOptions,
} from './text';

/**
 * Zod v4 helpers with exact, fix-oriented messages. Each one is a drop-in replacement for the
 * `z.string()...` chain it names, so existing schemas keep their shape:
 *
 * ```ts
 * // before: email: z.string().email('Enter a valid email address')
 * email: precise.email(),
 * // before: password: z.string().min(8, 'Password must be at least 8 characters').max(72)
 * password: precise.password(),
 * ```
 */

/** Adds one custom issue per message, in order. */
function addIssues(ctx: z.RefinementCtx, messages: Array<string | null | undefined>) {
  for (const message of messages) {
    if (message) ctx.addIssue({ code: 'custom', message });
  }
}

export interface PreciseEmailOptions {
  /** Message when the value is missing entirely (default "Enter your email address"). */
  requiredMessage?: string;
}

/** Email with the exact problem named (missing "@", no domain, spaces, bad characters...). */
function email(options: PreciseEmailOptions = {}) {
  const required = options.requiredMessage ?? 'Enter your email address';
  return z.string({ error: required }).superRefine((value, ctx) => {
    const issue = emailIssue(value);
    addIssues(ctx, [issue === 'Enter your email address' ? required : issue]);
  });
}

/** Password; one issue per unmet rule ("Add 2 more characters", "Add a number"). */
function password(policy: PasswordPolicy = DEFAULT_PASSWORD_POLICY) {
  return z
    .string({ error: 'Enter a password' })
    .superRefine((value, ctx) => addIssues(ctx, passwordIssues(value, policy)));
}

/** Login password: only requires that something is typed (never reveal the policy at sign-in). */
function passwordRequired(message = 'Enter your password') {
  return z.string({ error: message }).min(1, message);
}

export interface RequiredTextOptions extends LengthOptions {
  /** Override the generated "Enter full name" message. */
  message?: string;
  /** Trim before checking (default true). Whitespace-only counts as empty. */
  trim?: boolean;
}

/** Required text: "Enter full name" when empty, then exact length feedback. */
function requiredText(label: string, options: RequiredTextOptions = {}) {
  const message = options.message ?? requiredMessage(label);
  const trim = options.trim ?? true;
  return z.string({ error: message }).superRefine((value, ctx) => {
    const checked = trim ? value.trim() : value;
    if (checked === '') return addIssues(ctx, [message]);
    addIssues(ctx, [lengthIssue(checked, options)]);
  });
}

/** Length only (empty is allowed unless `min` is set): "3 characters too many (100 maximum)". */
function length(options: LengthOptions) {
  return z.string().superRefine((value, ctx) => addIssues(ctx, [lengthIssue(value, options)]));
}

export interface PreciseUrlOptions extends UrlOptions {
  /** Empty is rejected with "Enter a link" (default false: empty passes). */
  required?: boolean;
}

/** Link: "Add https:// at the start", missing domain, spaces. */
function url(options: PreciseUrlOptions = {}) {
  return z.string().superRefine((value, ctx) => {
    if (value.trim() === '') return addIssues(ctx, [options.required ? 'Enter a link' : null]);
    addIssues(ctx, [urlIssue(value, options)]);
  });
}

/** Slug: names the offending character ("\" \" isn't allowed", "Use lowercase letters..."). */
function slug(options: SlugOptions & { required?: boolean } = {}) {
  return z.string().superRefine((value, ctx) => {
    if (value === '') return addIssues(ctx, [options.required ? 'Enter a slug' : null]);
    addIssues(ctx, [slugIssue(value, options)]);
  });
}

/** Number with exact range feedback ("Enter a number from 1 to 100"). */
function numberRange(options: NumberRangeOptions = {}) {
  return z
    .number({ error: 'Enter a number' })
    .superRefine((value, ctx) => addIssues(ctx, [numberRangeIssue(value, options)]));
}

/**
 * Confirm field next to a value you can read lazily, for example from a form:
 * `confirm: precise.match(() => getValues('password'))`.
 */
function match(getOther: () => string, subject = 'Passwords') {
  return z
    .string({ error: matchIssue('', '', subject) ?? undefined })
    .superRefine((value, ctx) => addIssues(ctx, [matchIssue(value, getOther(), subject)]));
}

/**
 * Object-level confirm check: attaches "Passwords don't match yet" to `confirmField`.
 *
 * ```ts
 * const schema = precise.matchFields(
 *   z.object({ password: precise.password(), confirmPassword: z.string() }),
 *   'password',
 *   'confirmPassword',
 * );
 * ```
 */
function matchFields<S extends z.ZodType<Record<string, unknown>>>(
  schema: S,
  field: keyof z.output<S> & string,
  confirmField: keyof z.output<S> & string,
  subject = 'Passwords',
) {
  return schema.superRefine((data, ctx) => {
    const message = matchIssue(
      String(data[confirmField] ?? ''),
      String(data[field] ?? ''),
      subject,
    );
    if (message) ctx.addIssue({ code: 'custom', message, path: [confirmField] });
  });
}

/**
 * Turns a string schema into the `(value) => string | null` function the Field `validate` prop
 * takes, returning the first issue message.
 */
function validator(schema: z.ZodType<unknown>) {
  return (value: string): string | null => {
    const result = schema.safeParse(value);
    return result.success ? null : (result.error.issues[0]?.message ?? 'Check this value');
  };
}

/** The precise validators. `precise.email()`, `precise.password()`, `precise.requiredText('Full name')`... */
export const precise = {
  email,
  password,
  passwordRequired,
  requiredText,
  length,
  url,
  slug,
  numberRange,
  match,
  matchFields,
  validator,
  /** Pure message functions (no zod), for custom validation. */
  issue: {
    email: emailIssue,
    password: passwordIssues,
    length: lengthIssue,
    url: urlIssue,
    slug: slugIssue,
    numberRange: numberRangeIssue,
    match: matchIssue,
  },
} as const;
