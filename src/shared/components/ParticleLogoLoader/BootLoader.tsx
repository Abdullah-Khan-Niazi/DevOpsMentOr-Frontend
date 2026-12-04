import { useEffect, useState } from 'react';
import { ParticleLogoLoader } from './ParticleLogoLoader';
import { beginCover, releaseCover } from './bootSignal';

/** Hold the finished logo briefly so the fill reads as complete before the overlay fades. */
const SETTLE_MS = 450;
const FADE_MS = 400;
/** Never block the page longer than this, whatever is still loading. */
const MAX_WAIT_MS = 6000;
/** Once per full page load: client-side navigations back to the page skip the overlay. */
let booted = false;
export function BootLoader({ label = 'DevOpsMentor' }: { label?: string }) {
  const [phase, setPhase] = useState<'loading' | 'fading' | 'done'>(() =>
    booted ? 'done' : 'loading',
  );
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (booted) return;
    beginCover();
    let cancelled = false;
    // Lazy images only load on scroll, so they are not part of first paint.
    const images = Array.from(document.images).filter((img) => img.loading !== 'lazy');
    const total = images.length + 1; // +1 for fonts
    let loaded = 0;
    const tick = () => {
      loaded += 1;
      if (!cancelled) setProgress(Math.min(1, loaded / total));
    };
    const waits = images.map((img) =>
      img.complete
        ? (tick(), Promise.resolve())
        : new Promise<void>((resolve) => {
            const done = () => {
              tick();
              resolve();
            };
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
          }),
    );
    waits.push(document.fonts.ready.then(tick));

    Promise.race([
      Promise.all(waits),
      new Promise((resolve) => setTimeout(resolve, MAX_WAIT_MS)),
    ]).then(() => {
      if (cancelled) return;
      setProgress(1);
      setTimeout(() => {
        if (cancelled) return;
        setPhase('fading');
        releaseCover();
      }, SETTLE_MS);
      setTimeout(() => {
        if (cancelled) return;
        booted = true;
        setPhase('done');
      }, SETTLE_MS + FADE_MS);
    });
    return () => {
      cancelled = true;
      releaseCover();
    };
  }, []);

  if (phase === 'done') return null;
  return (
    <div className="boot-loader" data-phase={phase}>
      <ParticleLogoLoader label={label} progress={progress} />
    </div>
  );
}
