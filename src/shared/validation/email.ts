import { z } from 'zod';
import { describeChar, joinChars, offendingChars } from './utils';

const LOCAL_BAD = /[^A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]/;
const DOMAIN_BAD = /[^A-Za-z0-9.-]/;

/**
 * Exact, fix-oriented message for an email value, or `null` when it is valid.
 * Checks run from the most obvious problem to the most subtle one.
 */
export function emailIssue(raw: string): string | null {
  const value = raw ?? '';
  if (value.trim() === '') return 'Enter your email address';

  if (/^\s/.test(value)) return 'Remove the space before your email';
  if (/\s$/.test(value)) return 'Remove the space after your email';
  if (/\s/.test(value)) return "Email can't contain spaces";

  const atCount = value.split('@').length - 1;
  if (atCount === 0) return 'Email is missing an "@"';
  if (atCount > 1) return 'Email can only contain one "@"';

  const [local, domain] = value.split('@') as [string, string];
  if (local === '') return 'Add the part before "@"';
  if (domain === '') return 'Add a domain after "@", like example.com';

  const badLocal = offendingChars(local, LOCAL_BAD);
  if (badLocal.length > 0) {
    return `Email can't contain ${joinChars(badLocal)} before the "@"`;
  }
  if (local.startsWith('.') || local.endsWith('.')) {
    return 'The part before "@" can\'t start or end with "."';
  }
  if (local.includes('..')) return 'The part before "@" can\'t have two "." in a row';
  if (local.length > 64) return 'The part before "@" is too long (64 characters at most)';

  const badDomain = offendingChars(domain, DOMAIN_BAD);
  if (badDomain.length > 0) {
    return `Domain can't contain ${joinChars(badDomain)}. Use letters, numbers, "-" and "."`;
  }
  if (!domain.includes('.')) return 'Domain is missing a ".", like example.com';
  if (domain.startsWith('.')) return `Domain can't start with ${describeChar('.')}`;
  if (domain.endsWith('.')) return 'Add the ending after the last ".", like .com';
  if (domain.includes('..')) return 'Domain has two "." in a row';

  const labels = domain.split('.');
  for (const label of labels) {
    if (label.startsWith('-') || label.endsWith('-')) {
      return `Domain part "${label}" can't start or end with "-"`;
    }
  }
  const tld = labels[labels.length - 1] as string;
  if (tld.length < 2) return `Domain ending ".${tld}" is too short, like .com`;
  if (/^\d+$/.test(tld)) return "Domain ending can't be only numbers";

  // Last line of defence: anything zod's own email rule rejects.
  if (!z.email().safeParse(value).success)
    return 'Enter a valid email address, like name@example.com';
  return null;
}
