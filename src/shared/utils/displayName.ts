/**
 * Display-only name helpers. Stored names stay untouched; these only tidy what the UI shows so
 * the same person reads identically in the header, sidebar, workspace switcher and profile.
 */

function titleCase(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/**
 * Collapses stray underscores and extra whitespace and title-cases an ALL-CAPS multi-word name:
 * `"ABDULLAH _NIAZI"` becomes `"Abdullah Niazi"`. Mixed-case names (`"Professor S"`, `"DevOps"`)
 * and single all-caps words (`"IBM"`) are left as typed.
 */
export function formatDisplayName(name?: string | null): string {
  if (!name) return '';
  const words = name.replace(/_+/g, ' ').split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const joined = words.join(' ');
  const isAllCaps = joined === joined.toUpperCase() && joined !== joined.toLowerCase();
  return isAllCaps && words.length > 1 ? words.map(titleCase).join(' ') : joined;
}

const HONORIFIC = /^(prof|professor|dr|mr|mrs|ms|mx)\.?$/i;

/** Up to two initials (first letters of the first two words) of the formatted display name. */
export function getInitials(name?: string | null, fallback = 'A'): string {
  const allWords = formatDisplayName(name).split(' ').filter(Boolean);
  // "Prof. Sarah Chen" is S.C., not P.S.; an id-like token ("F230017") is not part of a name either.
  const nameWords = allWords.filter((word) => !HONORIFIC.test(word) && !/\d/.test(word));
  const words = nameWords.length > 0 ? nameWords : allWords;
  if (words.length === 0) return fallback;
  return words
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join('')
    .toUpperCase();
}
