/**
 * Pure helpers for the `apply` callback of `useOptimisticMutation` on list caches
 * (`T[]` or a page object through the `select` / `update` accessors). They never mutate.
 *
 * ```tsx
 * useOptimisticMutation<{ id: number }, void, Lab[]>({
 *   queryKey: ['labs'],
 *   apply: (old, { id }) => listRemove(old, (l) => l.id === id),
 *   ...
 * })
 * ```
 */

/** Append (or prepend) a not-yet-confirmed item; give it a temporary id and `pending: true`. */
export function listAdd<T>(
  list: readonly T[] | undefined,
  item: T,
  at: 'start' | 'end' = 'end',
): T[] {
  const base = list ?? [];
  return at === 'start' ? [item, ...base] : [...base, item];
}

export function listRemove<T>(list: readonly T[] | undefined, match: (item: T) => boolean): T[] {
  return (list ?? []).filter((item) => !match(item));
}

export function listUpdate<T>(
  list: readonly T[] | undefined,
  match: (item: T) => boolean,
  patch: (item: T) => T,
): T[] {
  return (list ?? []).map((item) => (match(item) ? patch(item) : item));
}

/** Move the item at `from` to `to` (drag-and-drop reorder). Out-of-range indexes return the list. */
export function listReorder<T>(list: readonly T[] | undefined, from: number, to: number): T[] {
  const next = [...(list ?? [])];
  if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) return next;
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** Swap a temporary item for the server's version once the request confirms it. */
export function listReplace<T>(
  list: readonly T[] | undefined,
  match: (item: T) => boolean,
  next: T,
): T[] {
  return (list ?? []).map((item) => (match(item) ? next : item));
}
