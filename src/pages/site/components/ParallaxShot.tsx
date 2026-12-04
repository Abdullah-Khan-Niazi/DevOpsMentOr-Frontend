import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useReducedMotion } from '../hooks';
import './ParallaxShot.css';
import { ParticleImage } from '@/shared/components';

// Layered product screenshot: a soft shape behind, the screenshot in its frame, and a zoomed crop
// of the same image floating in front as a detail card. Scroll depth and the idle float live in
// CSS (ParallaxShot.css). Pointer tilt is driven by two CSS variables set from here, throttled
// with requestAnimationFrame. Everything is static under prefers-reduced-motion.

interface ParallaxShotProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  /**
   * Detail card crop, in source-image pixels. Pick a rectangle that frames one complete piece of
   * UI (a card, a table) so the floating card never slices text mid-word.
   */
  detail: { x: number; y: number; w: number; h: number };
  /** Wraps the screenshot (for example in a ProductFrame). */
  wrap?: (image: ReactNode) => ReactNode;
  className?: string;
}

export function ParallaxShot({
  src,
  alt,
  width,
  height,
  detail,
  wrap,
  className = '',
}: ParallaxShotProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    // Idle float runs only while the shot is on screen.
    const observer = new IntersectionObserver(([entry]) => {
      root.dataset.visible = entry.isIntersecting ? 'true' : 'false';
    });
    observer.observe(root);

    if (reduced || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return () => observer.disconnect();
    }

    let frame = 0;
    let nextX = 0;
    let nextY = 0;
    const flush = () => {
      frame = 0;
      root.style.setProperty('--mx', nextX.toFixed(3));
      root.style.setProperty('--my', nextY.toFixed(3));
    };
    const schedule = (x: number, y: number) => {
      nextX = x;
      nextY = y;
      if (!frame) frame = requestAnimationFrame(flush);
    };
    const onMove = (event: PointerEvent) => {
      const rect = root.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      schedule(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
    };
    const onLeave = () => schedule(0, 0);

    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    return () => {
      observer.disconnect();
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [reduced]);

  const aspect = detail.w / detail.h;
  const style = {
    '--detail-aspect': `${detail.w} / ${detail.h}`,
    // Wide crops (tables) get a wider card so their text stays legible.
    '--detail-width': aspect > 2 ? '64%' : aspect > 1.2 ? '50%' : '40%',
    '--detail-img-w': `${(width / detail.w) * 100}%`,
    '--detail-tx': `${(-detail.x / width) * 100}%`,
    '--detail-ty': `${(-detail.y / height) * 100}%`,
  } as CSSProperties;

  const image = (
    <ParticleImage
      className="pshot__img"
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
    />
  );

  return (
    <div ref={rootRef} className={`pshot ${className}`.trim()} style={style} data-visible="false">
      <div className="pshot__layer pshot__layer--shape" aria-hidden="true">
        <div className="pshot__float">
          <span className="pshot__shape" />
        </div>
      </div>
      <div className="pshot__layer pshot__layer--main">
        <div className="pshot__float">
          <div className="pshot__main">{wrap ? wrap(image) : image}</div>
        </div>
      </div>
      <div className="pshot__layer pshot__layer--detail" aria-hidden="true">
        <div className="pshot__float">
          <div className="pshot__detail">
            <ParticleImage
              className="pshot__detail-img"
              src={src}
              alt=""
              width={width}
              height={height}
              loading="lazy"
              decoding="async"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
