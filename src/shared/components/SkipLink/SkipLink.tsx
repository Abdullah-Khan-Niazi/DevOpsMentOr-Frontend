import './SkipLink.css';

export const MAIN_CONTENT_ID = 'main-content';

/**
 * "Skip to main content": first tab stop of every shell. Visually hidden until it receives keyboard
 * focus, then jumps to the page's `<main id="main-content" tabIndex={-1}>`.
 */
export function SkipLink({ targetId = MAIN_CONTENT_ID }: { targetId?: string }) {
  return (
    <a
      className="skip-link"
      href={`#${targetId}`}
      onClick={(event) => {
        const target = document.getElementById(targetId);
        if (!target) return;
        event.preventDefault();
        target.focus({ preventScroll: false });
      }}
    >
      Skip to main content
    </a>
  );
}
