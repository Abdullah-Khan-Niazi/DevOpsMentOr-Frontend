/** True while a BootLoader overlay is covering the page. */
let covering = false;
const waiters = new Set<() => void>();

export function beginCover() {
  covering = true;
}

export function releaseCover() {
  covering = false;
  waiters.forEach((resolve) => resolve());
  waiters.clear();
}

/**
 * Resolves once the first-load overlay starts fading (immediately when none is showing), so
 * entrance effects begin when the page can actually be seen.
 */
export function whenBooted(): Promise<void> {
  if (!covering) return Promise.resolve();
  return new Promise((resolve) => waiters.add(resolve));
}
