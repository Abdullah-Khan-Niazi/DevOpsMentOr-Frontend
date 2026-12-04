import { describeChar, lowerFirst, offendingChars, plural } from './utils';

/** "Enter full name" style message for an empty required field. */
export function requiredMessage(label: string): string {
  return `Enter ${lowerFirst(label)}`;
}

export interface LengthOptions {
  min?: number;
  max?: number;
}

/** Exact length feedback: "Add 2 more characters (3 minimum)" or "3 characters too many (100 maximum)". */
export function lengthIssue(value: string, { min, max }: LengthOptions): string | null {
  const length = value.length;
  if (min !== undefined && length < min) {
    return `Add ${plural(min - length, 'more character')} (${min} minimum)`;
  }
  if (max !== undefined && length > max) {
    return `${plural(length - max, 'character')} too many (${max} maximum)`;
  }
  return null;
}

export interface UrlOptions {
  /** Allowed schemes, default `['https', 'http']`. */
  protocols?: string[];
  /** Accept `localhost` and IP hosts without a dot (default false). */
  allowLocal?: boolean;
}

/** Fix-oriented message for a link, or `null` when valid. Empty is valid (pair with a required check). */
export function urlIssue(raw: string, options: UrlOptions = {}): string | null {
  const protocols = options.protocols ?? ['https', 'http'];
  const value = raw.trim();
  if (value === '') return null;
  if (/\s/.test(value)) return "Link can't contain spaces";

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//.exec(value);
  if (!schemeMatch) {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value) && !/^[^/]+:\d+(\/|$)/.test(value)) {
      return `Use a link that starts with ${protocols.map((p) => `${p}://`).join(' or ')}`;
    }
    return `Add ${protocols[0]}:// at the start`;
  }
  const scheme = (schemeMatch[1] as string).toLowerCase();
  if (!protocols.includes(scheme)) {
    return `Use a link that starts with ${protocols.map((p) => `${p}://`).join(' or ')}`;
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return 'This link is not complete. Check it, like https://example.com/page';
  }
  if (url.hostname === '') return `Add a domain after ${scheme}://, like example.com`;
  const isLocal =
    url.hostname === 'localhost' || /^[\d.]+$/.test(url.hostname) || url.hostname.includes(':');
  if (!url.hostname.includes('.') && !(options.allowLocal && isLocal)) {
    return 'Domain is missing a ".", like example.com';
  }
  return null;
}

export interface SlugOptions {
  /** Default `a-z`, `0-9` and `-`. */
  allowUnderscore?: boolean;
}

/** Names the first offending character of a slug, or `null` when valid. Empty is valid. */
export function slugIssue(value: string, options: SlugOptions = {}): string | null {
  if (value === '') return null;
  const allowed = options.allowUnderscore
    ? 'letters, numbers, "-" and "_"'
    : 'letters, numbers and "-"';
  const bad = options.allowUnderscore ? /[^a-z0-9_-]/ : /[^a-z0-9-]/;
  const first = offendingChars(value, bad)[0];
  if (first !== undefined) {
    if (first === ' ') return 'Replace the space with "-"';
    if (first !== first.toLowerCase()) {
      return `Use lowercase letters (change "${first}" to "${first.toLowerCase()}")`;
    }
    return `${describeChar(first)} isn't allowed. Use ${allowed}`;
  }
  if (value.startsWith('-') || value.endsWith('-'))
    return `Slug can't start or end with ${describeChar('-')}`;
  if (value.includes('--')) return 'Use a single "-" between words';
  return null;
}

export interface NumberRangeOptions {
  min?: number;
  max?: number;
  integer?: boolean;
}

/** Message for a number outside its range, or `null` when valid. */
export function numberRangeIssue(
  value: number | null | undefined,
  options: NumberRangeOptions = {},
): string | null {
  if (value === null || value === undefined || Number.isNaN(value)) return 'Enter a number';
  if (!Number.isFinite(value)) return 'Enter a number you can type out in full';
  if (options.integer && !Number.isInteger(value)) {
    return `Use a whole number (try ${Math.round(value)})`;
  }
  const { min, max } = options;
  if (min !== undefined && max !== undefined && (value < min || value > max)) {
    return `Enter a number from ${min} to ${max}`;
  }
  if (min !== undefined && value < min) return `Enter ${min} or more`;
  if (max !== undefined && value > max) return `Enter ${max} or less`;
  return null;
}

/** Confirm-field check. `null` when equal. Empty confirm gets its own prompt. */
export function matchIssue(value: string, other: string, subject = 'Passwords'): string | null {
  if (value === '')
    return `Re-enter ${lowerFirst(subject === 'Passwords' ? 'your password' : subject)} to confirm`;
  if (value !== other) return `${subject} don't match yet`;
  return null;
}
