import {
  useEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { Icon, type IconName } from '@/shared/components/Icon';
import { usePrefersReducedMotion } from '@/shared/hooks/usePrefersReducedMotion';
import { cn } from '@/shared/utils';
import { safeLinkUrl } from '@/shared/utils/safeUrl';
import './Button.css';

type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

/** Transient state of the action behind a button. */
export type ButtonStatus = 'idle' | 'loading' | 'success' | 'error';

export interface ButtonStatusLabels {
  /** Visible while `status="loading"`, for example "Saving…". */
  loading?: string;
  /** Visible after success, for example "Saved". */
  success?: string;
  /** Visible after a failure, for example "Couldn't save". */
  error?: string;
}

const SUCCESS_FLASH_MS = 1200;
const STATUS_RESET_MS = { success: 1600, error: 2400 } as const;
const MORPH_EXIT_MS = 260;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Backward compatible: same as `status="loading"` (centered spinner, label hidden, no layout shift
   *  unless `statusLabels.loading` is given, then the label morphs to that text). */
  isLoading?: boolean;
  /**
   * Transient text feedback. The label morphs (blur + scale crossfade) and the button's width
   * animates to the new text: loading shows a spinner plus `statusLabels.loading`, success shows a
   * check plus `statusLabels.success` and returns to idle after `statusResetMs`, error likewise.
   * Without `statusLabels` the original label stays and only the glyph changes.
   */
  status?: ButtonStatus;
  statusLabels?: ButtonStatusLabels;
  /** Time success / error stay visible before the button shows idle again (defaults 1600 / 2400 ms). */
  statusResetMs?: number;
  /** Fires when a success or error finished showing. Reset your own `status` state here. */
  onStatusSettled?: (status: 'success' | 'error') => void;
  /** Screen reader text announced while loading (the visible label stays in place, no layout shift). */
  loadingLabel?: string;
  /** Rising edge shows a check icon for 1.2 s, then the button reverts. Prefer `status="success"`. */
  isSuccess?: boolean;
  /** Announced politely when `isSuccess` turns true. */
  successLabel?: string;
  withArrow?: boolean;
  /** Material symbol rendered through `Icon` (preferred over `icon`). */
  iconName?: IconName;
  /** Custom icon node (kept for existing call sites). */
  icon?: ReactNode;
  iconPosition?: 'left' | 'right';
  /**
   * Link mode: renders an anchor styled as a button. App paths (`/learn`) render a react-router
   * `<Link>` (client navigation, same markup); external URLs, `external`, `download` and
   * `target="_blank"` render a plain `<a>`. The URL is allowlisted (http(s), mailto, app paths).
   */
  href?: string;
  /** Link mode: open in a new tab with `rel="noopener noreferrer"`. */
  external?: boolean;
  /** Link mode: suggest a download filename (or an empty string for the server default). */
  download?: string;
  /** Router link only: replace the current history entry. */
  replace?: boolean;
  /** Router link only: location state passed to the next route. */
  state?: unknown;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

const ICON_SIZE: Record<ButtonSize, number> = { sm: 16, md: 18, lg: 18 };

/**
 * Keeps the previous content mounted for one exit animation while the new content enters, and
 * animates the slot's width to the new content (so "Save" -> "Saving…" never jumps).
 */
function MorphSlot({ stateKey, children }: { stateKey: string; children: ReactNode }) {
  const reduceMotion = usePrefersReducedMotion();
  const [snapshot, setSnapshot] = useState({ key: stateKey, node: children });
  const [leaving, setLeaving] = useState<{ key: string; node: ReactNode } | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const itemRef = useRef<HTMLSpanElement>(null);

  if (stateKey !== snapshot.key) {
    setLeaving(snapshot);
    setSnapshot({ key: stateKey, node: children });
  }

  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(() => setLeaving(null), MORPH_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [leaving]);

  useEffect(() => {
    const element = itemRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setWidth(element.getBoundingClientRect().width));
    observer.observe(element);
    return () => observer.disconnect();
  }, [stateKey]);

  return (
    <span
      className="btn__morph"
      style={width !== null && !reduceMotion ? { width: `${width}px` } : undefined}
    >
      {leaving ? (
        <span
          key={`out-${leaving.key}`}
          className="btn__morph-item btn__morph-item--out"
          aria-hidden="true"
        >
          {leaving.node}
        </span>
      ) : null}
      <span
        key={stateKey}
        ref={itemRef}
        className={cn('btn__morph-item', leaving && 'btn__morph-item--in')}
      >
        {children}
      </span>
    </span>
  );
}

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  status,
  statusLabels,
  statusResetMs,
  onStatusSettled,
  loadingLabel,
  isSuccess = false,
  successLabel = 'Done',
  withArrow = false,
  iconName,
  icon,
  iconPosition = 'left',
  disabled,
  className,
  children,
  type = 'button',
  href,
  external = false,
  download,
  replace,
  state,
  ...props
}: ButtonProps) {
  const inRouter = useInRouterContext();
  const [previousSuccess, setPreviousSuccess] = useState(isSuccess);
  const [showSuccess, setShowSuccess] = useState(false);

  if (isSuccess !== previousSuccess) {
    setPreviousSuccess(isSuccess);
    if (isSuccess) setShowSuccess(true);
  }

  useEffect(() => {
    if (!showSuccess) return;
    const timer = window.setTimeout(() => setShowSuccess(false), SUCCESS_FLASH_MS);
    return () => window.clearTimeout(timer);
  }, [showSuccess]);

  // ─── Transient status (success / error return to idle on their own) ──────────────────────
  const morphEnabled = status !== undefined || statusLabels !== undefined;
  const requested: ButtonStatus = status ?? (isLoading ? 'loading' : 'idle');
  const [previousRequested, setPreviousRequested] = useState(requested);
  const [settledFor, setSettledFor] = useState<ButtonStatus | null>(null);
  if (requested !== previousRequested) {
    setPreviousRequested(requested);
    setSettledFor(null);
  }
  const settledRef = useRef(onStatusSettled);
  useEffect(() => {
    settledRef.current = onStatusSettled;
  });
  useEffect(() => {
    if (requested !== 'success' && requested !== 'error') return;
    const timer = window.setTimeout(() => {
      setSettledFor(requested);
      settledRef.current?.(requested);
    }, statusResetMs ?? STATUS_RESET_MS[requested]);
    return () => window.clearTimeout(timer);
  }, [requested, statusResetMs]);

  const display: ButtonStatus = settledFor === requested ? 'idle' : requested;
  const busy = display === 'loading';
  const legacyLoading = !morphEnabled && isLoading;

  const iconSize = ICON_SIZE[size];
  const baseIcon = iconName ? <Icon name={iconName} size={iconSize} /> : icon;

  const linkUrl = href !== undefined ? safeLinkUrl(href) : null;
  const isLink = href !== undefined && linkUrl !== null && !disabled && !busy;
  const targetBlank = (props as { target?: string }).target === '_blank';
  const useRouter =
    isLink &&
    inRouter &&
    !external &&
    download === undefined &&
    !targetBlank &&
    linkUrl.startsWith('/');

  const leading = (node: ReactNode) => (
    <span className="btn__icon" aria-hidden="true">
      {node}
    </span>
  );

  // ─── Content ─────────────────────────────────────────────────────────────────────────
  let content: ReactNode;
  if (morphEnabled) {
    let slot: ReactNode;
    if (display === 'loading') {
      slot = (
        <>
          {leading(<span className="spin-ring btn__spinner" />)}
          <span className="btn__label">{statusLabels?.loading ?? children}</span>
        </>
      );
    } else if (display === 'success') {
      slot = (
        <>
          {leading(<Icon name="check" size={iconSize} />)}
          <span className="btn__label">{statusLabels?.success ?? children}</span>
        </>
      );
    } else if (display === 'error') {
      slot = (
        <>
          {leading(<Icon name="error" size={iconSize} />)}
          <span className="btn__label">{statusLabels?.error ?? children}</span>
        </>
      );
    } else {
      slot = (
        <>
          {baseIcon && iconPosition === 'left' ? leading(baseIcon) : null}
          <span className="btn__label">{children}</span>
          {baseIcon && iconPosition === 'right' ? leading(baseIcon) : null}
          {withArrow ? (
            <span className="btn__arrow" aria-hidden="true">
              <Icon name="arrow-right" size={14} className="btn__arrow-icon" />
            </span>
          ) : null}
        </>
      );
    }
    content = (
      <span className="btn__content">
        <MorphSlot stateKey={display}>{slot}</MorphSlot>
      </span>
    );
  } else {
    const iconNode = showSuccess ? <Icon name="check" size={iconSize} /> : baseIcon;
    const placeRight = iconPosition === 'right' && !showSuccess;
    content = (
      <span className="btn__content">
        {iconNode && !placeRight ? leading(iconNode) : null}
        <span className="btn__label">{children}</span>
        {iconNode && placeRight ? leading(iconNode) : null}
        {withArrow ? (
          <span className="btn__arrow" aria-hidden="true">
            <Icon name="arrow-right" size={14} className="btn__arrow-icon" />
          </span>
        ) : null}
      </span>
    );
  }

  const announcement = morphEnabled
    ? display === 'loading'
      ? (statusLabels?.loading ?? loadingLabel ?? '')
      : display === 'success'
        ? (statusLabels?.success ?? successLabel)
        : display === 'error'
          ? (statusLabels?.error ?? '')
          : ''
    : showSuccess
      ? successLabel
      : '';

  const classes = cn(
    'btn',
    'state-layer',
    `btn--${variant}`,
    `btn--${size}`,
    legacyLoading && 'btn--loading',
    (showSuccess || (morphEnabled && display === 'success')) && 'btn--success',
    className,
  );
  const tail = (
    <>
      {legacyLoading ? (
        // The spinner is centered over the (hidden but in-flow) content, so loading never changes
        // the button's width. `loadingLabel` is announced, not shown.
        <span className="btn__spinner-wrap">
          <span className="spin-ring btn__spinner" aria-hidden="true" />
          {loadingLabel ? (
            <span className="sr-only" role="status" aria-live="polite">
              {loadingLabel}
            </span>
          ) : null}
        </span>
      ) : null}
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </>
  );
  const dataStatus = morphEnabled && display !== 'idle' ? display : undefined;

  if (useRouter) {
    return (
      <Link
        {...(props as unknown as Omit<ComponentProps<typeof Link>, 'to'>)}
        to={linkUrl}
        replace={replace}
        state={state}
        className={classes}
        data-status={dataStatus}
      >
        {content}
        {tail}
      </Link>
    );
  }

  if (isLink) {
    return (
      <a
        {...(props as unknown as AnchorHTMLAttributes<HTMLAnchorElement>)}
        href={linkUrl}
        download={download}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        className={classes}
        data-status={dataStatus}
      >
        {content}
        {tail}
      </a>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled || href !== undefined || isLoading || busy}
      {...props}
      className={classes}
      aria-busy={isLoading || busy || undefined}
      data-status={dataStatus}
    >
      {content}
      {tail}
    </button>
  );
}
