import { useEffect } from 'react';

const DISMISSED = 'data-tooltip-dismissed';

/** Elements whose CSS tooltip (`data-tooltip`) is showing now: hovered or keyboard-focused. */
function visibleTooltipHosts(): HTMLElement[] {
  const hosts = new Set<HTMLElement>();
  document.querySelectorAll<HTMLElement>('[data-tooltip]:hover').forEach((el) => hosts.add(el));
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.matches('[data-tooltip]:focus-visible')) {
    hosts.add(active);
  }
  return [...hosts];
}

/**
 * WCAG 1.4.13 (dismissible): Esc hides the tooltip that is showing, without moving focus or the
 * pointer and without stopping the key (an open drawer still closes on the same press). The
 * tooltip stays hidden until the pointer leaves the control or focus moves away, then it works
 * normally again. Mount once at the app root.
 */
export function useTooltipDismiss(): void {
  useEffect(() => {
    const clear = (el: Element) => el.removeAttribute(DISMISSED);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      for (const host of visibleTooltipHosts()) {
        host.setAttribute(DISMISSED, 'true');
        host.addEventListener('pointerleave', () => clear(host), { once: true });
        host.addEventListener('blur', () => clear(host), { once: true });
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
}
