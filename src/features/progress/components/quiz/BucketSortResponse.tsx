import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@/shared/components/Icon';
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion';
import type { QuizResponseProps } from './QuestionResponses';
import './BucketSort.css';

/** Pixels the pointer must travel before a press becomes a drag (a tap never drags). */
const DRAG_SLOP = 5;
/** Viewport edge band (px) that scrolls the page while a card is held there. */
const SCROLL_EDGE = 72;
const SCROLL_STEP = 14;
const SETTLE_MS = 220;
const SETTLE_EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';
const MAX_ROWS = 6;

/** A drop target: a bucket (1-based, as in the answer payload) or the deck (return a card). */
type DropTarget = number | 'deck';

interface DragState {
  id: number;
  text: string;
  /** Where the card came from: the deck or a 1-based bucket. */
  source: DropTarget;
  /** Viewport position of the ghost's top-left corner when the drag began. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The drop is committed and the ghost is gliding to its resting place. */
  settling: boolean;
}

interface Press {
  id: number;
  text: string;
  source: DropTarget;
  pointerId: number;
  startX: number;
  startY: number;
  offsetX: number;
  offsetY: number;
  rect: DOMRect;
  started: boolean;
}

interface KeyboardPick {
  id: number;
  /** 1-based bucket the card would be dropped into. */
  target: number;
}

type FocusIntent = { kind: 'deck' } | { kind: 'card'; id: number };

export interface BucketsResponseProps extends QuizResponseProps {
  /** `board` shows only the buckets (the review); `deck` adds the card deck on top. */
  variant?: 'deck' | 'board';
}

function dropTargetAt(x: number, y: number): DropTarget | null {
  const zone = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop]');
  const raw = zone?.dataset.drop;
  if (raw === undefined) return null;
  if (raw === 'deck') return 'deck';
  const bucket = Number(raw);
  return Number.isInteger(bucket) ? bucket : null;
}

function cardCount(count: number): string {
  return `${count} ${count === 1 ? 'card' : 'cards'}`;
}

/**
 * `bucket_sort`: a deck that shows one card at a time above N bucket columns. A card moves by
 * pointer drag (mouse, pen and touch share one path), by keyboard (focus it, Space picks it up,
 * arrows or Tab choose a bucket, Enter drops, Escape cancels) or by the "Move to" buttons. A placed
 * card is a chip that can be dragged on or removed. Every card must be placed before submit; the
 * answer payload (`placements: [{ answerId, bucket }]`) is unchanged.
 */
export function BucketsResponse({
  question,
  value,
  onChange,
  disabled,
  outcome = null,
  correct = null,
  variant = 'deck',
}: BucketsResponseProps) {
  const buckets = question.buckets ?? [];
  const cards = question.options;
  const placements: Record<number, number> = value.kind === 'buckets' ? value.placements : {};
  const reduceMotion = usePrefersReducedMotion();
  const hintId = useId();

  const rootRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<FocusIntent | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const scrollDirRef = useRef(0);
  const latest = useRef({ placements, onChange, disabled, reduceMotion });
  useLayoutEffect(() => {
    latest.current = { placements, onChange, disabled, reduceMotion };
  });

  const [shownId, setShownId] = useState<number | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [over, setOver] = useState<DropTarget | null>(null);
  const [pick, setPick] = useState<KeyboardPick | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const readOnly = disabled || variant === 'board';
  const bucketOf = (answerId: number): number | undefined => {
    const bucket = placements[answerId];
    return bucket !== undefined && bucket >= 1 && bucket <= buckets.length ? bucket : undefined;
  };
  const unplaced = cards.filter((card) => bucketOf(card.answerId) === undefined);
  const shown = unplaced.find((card) => card.answerId === shownId) ?? unplaced[0];
  const left = unplaced.length;
  const textOf = (answerId: number) =>
    cards.find((card) => card.answerId === answerId)?.answerText ?? 'Card';
  const countIn = (bucket: number) =>
    cards.filter((card) => bucketOf(card.answerId) === bucket).length;
  const rows = Math.min(MAX_ROWS, Math.ceil(cards.length / Math.max(buckets.length, 1)) + 1);

  // Focus follows a card to its new place (a drop removes the focused element from the deck).
  useEffect(() => {
    const intent = focusRef.current;
    if (!intent) return;
    focusRef.current = null;
    const selector =
      intent.kind === 'deck'
        ? '[data-deck-card] .bucket-card'
        : `.bucket-card[data-card="${intent.id}"]`;
    rootRef.current?.querySelector<HTMLElement>(selector)?.focus();
  });

  // Leaving mid-drag (the question changed, the page unmounted) must not leave listeners behind.
  useEffect(() => () => cleanupRef.current?.(), []);

  // Hold a card near the top or bottom edge of the viewport and the page scrolls under it.
  const dragging = drag !== null && !drag.settling;
  useEffect(() => {
    if (!dragging) return;
    let frame = 0;
    const tick = () => {
      if (scrollDirRef.current !== 0) {
        window.scrollBy(0, scrollDirRef.current * SCROLL_STEP);
        setOver(dropTargetAt(pointerRef.current.x, pointerRef.current.y));
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [dragging]);

  // The drop is committed: the ghost glides from where it was released to the card's new place.
  const settling = drag?.settling === true;
  const settlingId = drag?.id;
  useEffect(() => {
    if (!settling) return;
    const ghost = ghostRef.current;
    const target = rootRef.current?.querySelector<HTMLElement>(
      `.bucket-card[data-card="${settlingId}"]`,
    );
    if (!ghost || !target) {
      const timer = window.setTimeout(() => setDrag(null), 0);
      return () => window.clearTimeout(timer);
    }
    const from = ghost.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const animation = ghost.animate(
      [
        {
          transform: `translate3d(${from.left}px, ${from.top}px, 0)`,
          scale: '1.03',
          width: `${from.width}px`,
          height: `${from.height}px`,
        },
        {
          transform: `translate3d(${to.left}px, ${to.top}px, 0)`,
          scale: '1',
          width: `${to.width}px`,
          height: `${to.height}px`,
        },
      ],
      { duration: SETTLE_MS, easing: SETTLE_EASING, fill: 'forwards' },
    );
    animation.onfinish = () => setDrag(null);
    return () => animation.cancel();
  }, [settling, settlingId]);

  if (buckets.length < 2) {
    return (
      <p role="alert" className="text-sm text-signal">
        This bucket sort question has no buckets yet. Ask your instructor to fix this question.
      </p>
    );
  }

  const verdictOf = (answerId: number): 'correct' | 'incorrect' | null => {
    if (outcome === null) return null;
    const expected = correct?.placements?.find((entry) => entry.answerId === answerId)?.bucket;
    if (expected !== undefined) return expected === bucketOf(answerId) ? 'correct' : 'incorrect';
    return outcome === 'correct' ? 'correct' : null;
  };

  const place = (answerId: number, bucket: number, focus: FocusIntent | null) => {
    const current = latest.current.placements;
    if (current[answerId] === bucket) return;
    const remaining = unplaced.filter((card) => card.answerId !== answerId);
    if (answerId === shown?.answerId) {
      const at = unplaced.findIndex((card) => card.answerId === answerId);
      setShownId(remaining[Math.min(at, remaining.length - 1)]?.answerId ?? null);
    }
    focusRef.current = focus;
    latest.current.onChange({ kind: 'buckets', placements: { ...current, [answerId]: bucket } });
    const total = remaining.length;
    setAnnouncement(
      `${textOf(answerId)} placed in ${buckets[bucket - 1]}. ${
        total === 0 ? 'All cards placed.' : `${cardCount(total)} left.`
      }`,
    );
  };

  const remove = (answerId: number) => {
    const next = { ...latest.current.placements };
    delete next[answerId];
    setShownId(answerId);
    focusRef.current = { kind: 'deck' };
    latest.current.onChange({ kind: 'buckets', placements: next });
    setAnnouncement(`${textOf(answerId)} returned to the deck. ${cardCount(left + 1)} left.`);
  };

  /** Where focus goes after a card is dropped: the next deck card, or the card itself when none is left. */
  const afterPlace = (answerId: number, fromDeck: boolean): FocusIntent =>
    fromDeck && left > 1 ? { kind: 'deck' } : { kind: 'card', id: answerId };

  // ─── Pointer drag ─────────────────────────────────────────────────────────────
  function handlePointerDown(
    event: ReactPointerEvent<HTMLElement>,
    id: number,
    source: DropTarget,
  ) {
    if (readOnly || event.button !== 0 || !event.isPrimary) return;
    cleanupRef.current?.();
    // Grabbing a card that is still gliding home interrupts the glide and picks it up again.
    setDrag((previous) => (previous?.settling ? null : previous));

    const element = event.currentTarget;
    const rect = element.getBoundingClientRect();
    const press: Press = {
      id,
      text: textOf(id),
      source,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      rect,
      started: false,
    };
    try {
      element.setPointerCapture(event.pointerId);
    } catch {
      // Capture is only a convenience; window listeners still see the pointer.
    }

    const moveGhost = (x: number, y: number) => {
      pointerRef.current = { x, y };
      const ghost = ghostRef.current;
      if (ghost) {
        ghost.style.transform = `translate3d(${x - press.offsetX}px, ${y - press.offsetY}px, 0)`;
      }
      scrollDirRef.current = y < SCROLL_EDGE ? -1 : y > window.innerHeight - SCROLL_EDGE ? 1 : 0;
      setOver(dropTargetAt(x, y));
    };

    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== press.pointerId) return;
      if (!press.started) {
        if (Math.hypot(move.clientX - press.startX, move.clientY - press.startY) < DRAG_SLOP) {
          return;
        }
        press.started = true;
        setPick(null);
        setDrag({
          id,
          text: press.text,
          source,
          x: press.rect.left,
          y: press.rect.top,
          width: press.rect.width,
          height: press.rect.height,
          settling: false,
        });
      }
      move.preventDefault();
      moveGhost(move.clientX, move.clientY);
    };

    const finish = (end: PointerEvent) => {
      if (end.pointerId !== press.pointerId) return;
      cleanup();
      if (!press.started) return;
      scrollDirRef.current = 0;
      setOver(null);
      const target = end.type === 'pointercancel' ? null : dropTargetAt(end.clientX, end.clientY);
      if (typeof target === 'number' && target !== source) {
        place(id, target, null);
      } else if (target === 'deck' && source !== 'deck') {
        remove(id);
      }
      if (latest.current.reduceMotion) {
        setDrag(null);
      } else {
        setDrag((previous) => (previous ? { ...previous, settling: true } : previous));
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      cleanupRef.current = null;
    };
    cleanupRef.current = cleanup;
    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  }

  // ─── Keyboard ─────────────────────────────────────────────────────────────────
  const describeTarget = (bucket: number) =>
    `Bucket ${bucket} of ${buckets.length}: ${buckets[bucket - 1]}, ${cardCount(countIn(bucket))}. Press Enter to drop.`;

  function handleKeyDown(event: ReactKeyboardEvent<HTMLElement>, id: number, source: DropTarget) {
    if (readOnly || event.altKey || event.ctrlKey || event.metaKey) return;
    if (pick?.id !== id) {
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        const start = source === 'deck' ? 1 : source;
        setPick({ id, target: start });
        setAnnouncement(
          `Picked up ${textOf(id)}. Use the arrow keys or Tab to choose a bucket, Enter to drop, Escape to cancel. ${describeTarget(start)}`,
        );
      }
      return;
    }
    const total = buckets.length;
    const step = (delta: number) => {
      event.preventDefault();
      const target = ((pick.target - 1 + delta + total) % total) + 1;
      setPick({ id, target });
      setAnnouncement(describeTarget(target));
    };
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        step(1);
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        step(-1);
        break;
      case 'Tab':
        step(event.shiftKey ? -1 : 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        setPick(null);
        if (pick.target === source) {
          setAnnouncement(`${textOf(id)} stays in ${buckets[pick.target - 1]}.`);
        } else {
          place(id, pick.target, afterPlace(id, source === 'deck'));
        }
        break;
      case 'Escape':
        event.preventDefault();
        setPick(null);
        setAnnouncement(`Move cancelled. ${textOf(id)} stays where it was.`);
        break;
      default:
        if (/^[1-9]$/.test(event.key) && Number(event.key) <= total) {
          event.preventDefault();
          const target = Number(event.key);
          setPick({ id, target });
          setAnnouncement(describeTarget(target));
        }
    }
  }

  const cancelPick = (id: number) => {
    if (pick?.id !== id) return;
    setPick(null);
    setAnnouncement('Move cancelled.');
  };

  const ghostFor = (id: number): 'drag' | 'settle' | undefined =>
    drag?.id === id ? (drag.settling ? 'settle' : 'drag') : undefined;

  const cardClass = 'bucket-card state-layer';
  const showMany = buckets.length > 4;

  const goTo = (delta: number) => {
    if (left < 2 || !shown) return;
    const at = unplaced.findIndex((card) => card.answerId === shown.answerId);
    const next = unplaced[(at + delta + left) % left];
    setShownId(next.answerId);
    setAnnouncement(`Card ${((at + delta + left) % left) + 1} of ${left}: ${next.answerText}`);
  };

  const hint =
    'Press Space to pick up this card, the arrow keys or Tab to choose a bucket, Enter to drop and Escape to cancel. You can also drag it.';

  return (
    <div
      ref={rootRef}
      className="bucket-sort"
      data-readonly={readOnly ? 'true' : undefined}
      style={
        { '--bucket-cols': Math.min(buckets.length, 4), '--bucket-rows': rows } as CSSProperties
      }
    >
      <p id={hintId} className="sr-only">
        {hint}
      </p>

      {variant === 'deck' ? (
        <section aria-label="Card deck" className="bucket-deck surface-dark">
          <h3 className="bucket-deck__title">Drag the items into the correct bucket</h3>

          <div
            className="bucket-deck__well"
            data-drop={readOnly ? undefined : 'deck'}
            data-over={drag && over === 'deck' ? 'true' : undefined}
          >
            {shown ? (
              <>
                <div data-deck-card>
                  <button
                    type="button"
                    data-card={shown.answerId}
                    disabled={readOnly}
                    aria-describedby={hintId}
                    aria-roledescription="draggable card"
                    data-lifted={pick?.id === shown.answerId ? 'true' : undefined}
                    data-ghost={ghostFor(shown.answerId)}
                    className={cardClass}
                    onPointerDown={(event) => handlePointerDown(event, shown.answerId, 'deck')}
                    onKeyDown={(event) => handleKeyDown(event, shown.answerId, 'deck')}
                    onBlur={() => cancelPick(shown.answerId)}
                  >
                    <span className="bucket-card__text">{shown.answerText}</span>
                    <Icon name="drag" size={18} className="bucket-card__grip" />
                  </button>
                </div>
                {!readOnly ? (
                  <fieldset className="bucket-moves">
                    <legend className="bucket-moves__label">Move this card to a bucket</legend>
                    {buckets.map((label, index) => (
                      <button
                        key={index}
                        type="button"
                        className="bucket-moves__button"
                        aria-label={`Move to bucket: ${label}`}
                        onClick={() =>
                          place(shown.answerId, index + 1, afterPlace(shown.answerId, true))
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </fieldset>
                ) : null}
              </>
            ) : (
              <p className="bucket-deck__done">
                <Icon name="check-circle" size={20} />
                Ready to submit
              </p>
            )}
          </div>

          <div className="bucket-deck__footer">
            <button
              type="button"
              className="bucket-deck__nav state-layer"
              aria-label="Previous card"
              disabled={readOnly || left < 2}
              onClick={() => goTo(-1)}
            >
              <Icon name="arrow-left" size={20} />
            </button>
            <p className="bucket-deck__count" aria-live="polite" aria-atomic="true">
              {left === 0 ? 'All cards placed' : `${cardCount(left)} left`}
            </p>
            <button
              type="button"
              className="bucket-deck__nav state-layer"
              aria-label="Next card"
              disabled={readOnly || left < 2}
              onClick={() => goTo(1)}
            >
              <Icon name="arrow-right" size={20} />
            </button>
          </div>
        </section>
      ) : null}

      <div
        className="bucket-columns"
        data-many={showMany ? 'true' : undefined}
        role="group"
        aria-label="Buckets"
      >
        {buckets.map((label, index) => {
          const bucket = index + 1;
          const members = cards.filter((card) => bucketOf(card.answerId) === bucket);
          const headingId = `${hintId}-bucket-${bucket}`;
          const isTarget =
            (drag !== null && !drag.settling && over === bucket) || pick?.target === bucket;
          return (
            <div key={bucket} className="bucket-column" data-drop={readOnly ? undefined : bucket}>
              <h3 id={headingId} className="bucket-column__title">
                {label}
              </h3>
              <div
                className="bucket-zone"
                data-over={isTarget ? 'true' : undefined}
                role="group"
                aria-label={`${label}: ${cardCount(members.length)}`}
              >
                {members.length === 0 ? (
                  <p className="bucket-zone__placeholder" aria-hidden="true">
                    Drop items here
                  </p>
                ) : (
                  <ul className="bucket-zone__list">
                    {members.map((card) => {
                      const verdict = verdictOf(card.answerId);
                      return (
                        <li
                          key={card.answerId}
                          className="bucket-chip"
                          data-verdict={verdict ?? undefined}
                        >
                          <button
                            type="button"
                            data-card={card.answerId}
                            disabled={readOnly}
                            aria-describedby={readOnly ? undefined : hintId}
                            aria-roledescription={readOnly ? undefined : 'draggable card'}
                            data-lifted={pick?.id === card.answerId ? 'true' : undefined}
                            data-ghost={ghostFor(card.answerId)}
                            className={cardClass}
                            onPointerDown={(event) =>
                              handlePointerDown(event, card.answerId, bucket)
                            }
                            onKeyDown={(event) => handleKeyDown(event, card.answerId, bucket)}
                            onBlur={() => cancelPick(card.answerId)}
                          >
                            {variant === 'deck' ? (
                              <Icon name="drag" size={18} className="bucket-card__grip" />
                            ) : null}
                            <span className="bucket-card__text">{card.answerText}</span>
                          </button>
                          {verdict ? (
                            <span className="bucket-chip__verdict">
                              <Icon
                                name={verdict === 'correct' ? 'check-circle' : 'x-circle'}
                                size={20}
                                selected
                              />
                              <span className="sr-only">
                                {verdict === 'correct' ? 'Correct' : 'Incorrect'}
                              </span>
                            </span>
                          ) : variant === 'deck' ? (
                            <button
                              type="button"
                              className="bucket-chip__remove state-layer"
                              aria-label={`Remove ${card.answerText} from ${label}`}
                              disabled={readOnly}
                              onClick={() => remove(card.answerId)}
                            >
                              <Icon name="undo" size={18} />
                            </button>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      {drag
        ? createPortal(
            <div
              ref={ghostRef}
              aria-hidden="true"
              className="bucket-ghost"
              style={{
                width: drag.width,
                height: drag.height,
                transform: `translate3d(${drag.x}px, ${drag.y}px, 0)`,
              }}
            >
              <span className="bucket-card__text">{drag.text}</span>
              <Icon name="drag" size={18} className="bucket-card__grip" />
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
