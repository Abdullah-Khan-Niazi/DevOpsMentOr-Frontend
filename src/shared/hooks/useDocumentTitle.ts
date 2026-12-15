import { useEffect } from 'react';

export const BRAND_TITLE = 'DevOpsMentOr';

/** `"Pricing · DevOpsMentOr"`, or just the brand when there is no page name. */
export function formatDocumentTitle(title?: string | null): string {
  return title ? `${title} · ${BRAND_TITLE}` : BRAND_TITLE;
}

/**
 * Sets the browser tab title. Route titles are applied centrally (see `RouteTitle` in the app
 * routes); call this from a page only to refine it with loaded data, e.g. a course name.
 */
export function useDocumentTitle(title?: string | null): void {
  useEffect(() => {
    document.title = formatDocumentTitle(title);
  }, [title]);
}
