/** Shared helpers for the precise validators. */

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Quotes a character for a message and makes invisible ones readable. */
export function describeChar(char: string): string {
  if (char === ' ') return 'a space';
  if (char === '\t') return 'a tab';
  if (char === '\n') return 'a line break';
  return `"${char}"`;
}

/** Unique characters of `value` that match `bad`, in order of first appearance. */
export function offendingChars(value: string, bad: RegExp): string[] {
  const flags = bad.flags.includes('g') ? bad.flags : `${bad.flags}g`;
  const found = value.match(new RegExp(bad.source, flags)) ?? [];
  return [...new Set(found)];
}

/** Joins `"a"`, `"b"` and `"c"` as `"a", "b" and "c"`. */
export function joinChars(chars: string[]): string {
  const parts = chars.map(describeChar);
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
