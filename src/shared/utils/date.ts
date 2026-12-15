// One date format across the app: `6 Nov 2026` and `6 Nov 2026, 14:05` (24 h, viewer's timezone).
// Relative time ("3 minutes ago") belongs in tooltips only: see formatRelativeTime in ./format.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type DateInput = string | number | Date | null | undefined;

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** `D MMM YYYY`, e.g. `6 Nov 2026`. Returns `fallback` (default em dash) for missing or invalid input. */
export function formatDate(value: DateInput, fallback = '—'): string {
  const date = toDate(value);
  if (!date) return fallback;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** `D MMM YYYY, HH:mm`, e.g. `6 Nov 2026, 14:05`. Returns `fallback` (default em dash) for missing or invalid input. */
export function formatDateTime(value: DateInput, fallback = '—'): string {
  const date = toDate(value);
  if (!date) return fallback;
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${formatDate(date)}, ${hh}:${mm}`;
}
