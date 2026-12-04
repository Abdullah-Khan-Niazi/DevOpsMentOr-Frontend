import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from '@/shared/components/Icon';
import { IconButton } from '@/shared/components/IconButton';
import { useToastStore, type ToastItem, type ToastType } from './toastStore';
import './Toast.css';

// Toast stack (top-right). Portaled into `body` as its own `.overlay-root`, so it
// stays interactive while a drawer or modal makes `#root` inert. Errors are
// announced in an assertive live region, everything else politely.

const ICON_BY_TYPE: Record<ToastType, IconName> = {
  success: 'check-circle',
  error: 'error',
  warning: 'warning',
  info: 'info',
};

/** Drag distance (px) past which a release dismisses, and the movement that starts a swipe. */
const SWIPE_DISMISS_PX = 72;
const SWIPE_START_PX = 6;

function ToastCard({ item }: { item: ToastItem }) {
  const dismiss = useToastStore((state) => state.dismiss);
  const [paused, setPaused] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const swipe = useRef<{ x: number; dx: number; active: boolean } | null>(null);
  const remainingRef = useRef(item.durationMs);
  const startedAtRef = useRef(0);
  const sticky = item.durationMs <= 0;

  // Auto dismiss. Hover, keyboard focus and an active touch all pause it; the progress bar
  // (CSS) pauses with it and the timer resumes with exactly the time left.
  useEffect(() => {
    if (sticky || paused || item.exiting) return;
    startedAtRef.current = Date.now();
    const timer = window.setTimeout(() => dismiss(item.id), remainingRef.current);
    return () => {
      window.clearTimeout(timer);
      remainingRef.current = Math.max(
        0,
        remainingRef.current - (Date.now() - startedAtRef.current),
      );
    };
  }, [sticky, paused, item.exiting, item.id, dismiss]);

  const resetSwipe = () => {
    const card = cardRef.current;
    if (card) {
      card.removeAttribute('data-dragging');
      card.style.removeProperty('translate');
      card.style.removeProperty('opacity');
    }
    swipe.current = null;
  };

  return (
    <div
      ref={cardRef}
      className={`toast toast--${item.type}`}
      data-state={item.exiting ? 'closed' : 'open'}
      data-paused={paused ? 'true' : undefined}
      style={{ ['--toast-duration' as string]: `${item.durationMs}ms` }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
      }}
      // Swipe to dismiss (touch / pen). Capture starts only after a few px of movement so taps
      // on the action and dismiss buttons still click.
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse') return;
        swipe.current = { x: event.clientX, dx: 0, active: false };
        setPaused(true);
      }}
      onPointerMove={(event) => {
        const state = swipe.current;
        const card = cardRef.current;
        if (!state || !card) return;
        const dx = event.clientX - state.x;
        if (!state.active) {
          if (Math.abs(dx) < SWIPE_START_PX) return;
          state.active = true;
          card.setPointerCapture(event.pointerId);
          card.setAttribute('data-dragging', 'true');
        }
        // Resist dragging back toward the screen, follow freely toward the edge.
        state.dx = dx < 0 ? dx * 0.25 : dx;
        card.style.translate = `${state.dx}px 0`;
        card.style.opacity = String(Math.max(0.25, 1 - Math.abs(state.dx) / 240));
      }}
      onPointerUp={(event) => {
        const state = swipe.current;
        if (!state) return;
        const wasActive = state.active;
        const dx = state.dx;
        if (wasActive) cardRef.current?.releasePointerCapture(event.pointerId);
        if (wasActive && dx > SWIPE_DISMISS_PX) {
          // Let the exit animation take over from where the finger left it.
          const card = cardRef.current;
          swipe.current = null;
          if (card) {
            card.style.setProperty('--swipe-x', `${dx}px`);
            card.style.setProperty('--swipe-o', card.style.opacity || '1');
            card.removeAttribute('data-dragging');
            card.style.removeProperty('translate');
            card.style.removeProperty('opacity');
          }
          dismiss(item.id);
        } else {
          resetSwipe();
        }
        setPaused(false);
      }}
      onPointerCancel={() => {
        resetSwipe();
        setPaused(false);
      }}
    >
      <Icon
        name={ICON_BY_TYPE[item.type]}
        size={18}
        filled={item.type === 'success'}
        className={`toast__icon toast__icon--${item.type}`}
      />
      <div className="toast__body">
        <div className="toast__message">{item.message}</div>
        {item.description ? <div className="toast__description">{item.description}</div> : null}
      </div>
      {item.action ? (
        <button
          type="button"
          className="toast__action state-layer"
          onClick={() => {
            item.action?.onClick();
            dismiss(item.id);
          }}
        >
          {item.action.label}
        </button>
      ) : null}
      <IconButton
        icon="x"
        label="Dismiss notification"
        size="sm"
        showTooltip={false}
        className="toast__dismiss"
        onClick={() => dismiss(item.id)}
      />
      {sticky ? null : <span className="toast__progress" aria-hidden="true" />}
    </div>
  );
}

export function ToastViewport() {
  const items = useToastStore((state) => state.items);
  const errors = items.filter((item) => item.type === 'error');
  const others = items.filter((item) => item.type !== 'error');

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="overlay-root toast-root">
      <div className="toast-viewport">
        <div className="toast-region" role="status" aria-live="polite" aria-relevant="additions">
          {others.map((item) => (
            <ToastCard key={item.id} item={item} />
          ))}
        </div>
        <div className="toast-region" aria-live="assertive" aria-relevant="additions">
          {errors.map((item) => (
            <ToastCard key={item.id} item={item} />
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
