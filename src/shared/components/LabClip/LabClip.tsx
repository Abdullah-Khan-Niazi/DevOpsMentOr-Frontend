import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion';
import './LabClip.css';

interface LabClipProps {
  className?: string;
  /** Text alternative for the whole clip (what happens in it). */
  description: string;
}

const SRC = '/media/lab-demo.webm';
const POSTER = '/media/lab-demo-poster.webp';

function saveDataOn(): boolean {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  return nav.connection?.saveData === true;
}

/**
 * Looping recording of the real lab workspace (sudo in the terminal, then the Mentor answering). Plays only
 * while on screen; reduced motion and Save-Data users get the still frame. It has no visible controls: a
 * click or Space/Enter on the clip pauses and resumes it (WCAG 2.2.2) and it is muted, so nothing competes
 * with the page.
 */
export function LabClip({ className, description }: LabClipProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduced = usePrefersReducedMotion();
  const [stillOnly] = useState(() => saveDataOn());
  const [userPaused, setUserPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const still = reduced || stillOnly;

  useEffect(() => {
    const el = ref.current;
    if (!el || still || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), {
      threshold: 0.25,
    });
    io.observe(el);
    return () => io.disconnect();
  }, [still]);

  useEffect(() => {
    const el = ref.current;
    if (!el || still) return;
    if (onScreen && !userPaused) void el.play().catch(() => undefined);
    else el.pause();
  }, [onScreen, userPaused, still]);

  const toggle = useCallback(() => setUserPaused((p) => !p), []);
  const onKey = (event: KeyboardEvent<HTMLVideoElement>) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      toggle();
    }
  };

  return (
    <figure className={`lab-clip${className ? ` ${className}` : ''}`}>
      <video
        ref={ref}
        className="lab-clip__video"
        src={still ? undefined : SRC}
        poster={POSTER}
        muted
        loop
        playsInline
        preload={still ? 'none' : 'metadata'}
        tabIndex={still ? -1 : 0}
        aria-label={`${description} Press Space to pause or resume.`}
        onClick={toggle}
        onKeyDown={onKey}
        disablePictureInPicture
        controlsList="nodownload noplaybackrate noremoteplayback"
      />
    </figure>
  );
}
