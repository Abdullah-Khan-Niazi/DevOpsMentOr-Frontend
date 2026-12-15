import {
  useEffect,
  useState,
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type ComponentProps,
  type MouseEventHandler,
  type ReactNode,
  type Ref,
} from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import { Icon, type IconName } from '@/shared/components/Icon';
import { StatusGlyph } from '@/shared/components/StatusIcon';
import { useStatusDisplay, type ActionStatus } from '@/shared/hooks/useStatusDisplay';
import { cn } from '@/shared/utils';
import { safeLinkUrl } from '@/shared/utils/safeUrl';
import './Button.css';

type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

/** Transient state of the action behind a button. */
export type ButtonStatus = ActionStatus;

export interface ButtonStatusLabels {
  /** Visible while `status="loading"`, for example "Saving…". */
  loading?: string;
  /** Visible after success, for example "Saved". */
  success?: string;
  /** Visible after a failure, for example "Couldn't save". */
  error?: string;
}

const SUCCESS_FLASH_MS = 1200;
const STATES = ['idle', 'loading', 'success', 'error'] as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Backward compatible: same as `status="loading"` without labels: the loader fades in over the
   *  label (no width change), held for at least 300ms. The button keeps focus (aria-disabled). */
  isLoading?: boolean;
  /**
   * Transient feedback with a text swap: idle "Save" -> loading "Saving…" (loader, held >= 300ms) ->
   * success "Saved" (drawn check, back to idle after 1.6s) or error (cross, back after 2.4s). Every
   * label sits in one grid cell, so the widest label sets the width and nothing shifts; the active
   * one slides in vertically with a blur cross-fade (transitions only, interruptible). Announced in
   * an aria-live region; `aria-busy` + `aria-disabled` while loading (focus is never lost).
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
  onClick,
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

  // Transient status: loading is held >= 300ms, success / error return to idle on their own.
  const morphEnabled = status !== undefined || statusLabels !== undefined;
  const requested: ButtonStatus = status ?? (isLoading ? 'loading' : 'idle');
  const display = useStatusDisplay(requested, {
    successMs: statusResetMs,
    errorMs: statusResetMs,
    onSettled: onStatusSettled,
  });
  const busy = display === 'loading';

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

  const arrow = withArrow ? (
    <span className="btn__arrow" aria-hidden="true">
      <Icon name="arrow-right" size={14} className="btn__arrow-icon" />
    </span>
  ) : null;

  // ─── Content ─────────────────────────────────────────────────────────────────────────
  let content: ReactNode;
  if (morphEnabled) {
    // Every state is rendered in the same grid cell: the widest one sets the button's width (no
    // measuring, no layout shift) and the active one cross-fades in with a vertical slide + blur.
    const stateContent = (s: (typeof STATES)[number]): ReactNode => {
      if (s === 'idle') {
        return (
          <>
            {baseIcon && iconPosition === 'left' ? leading(baseIcon) : null}
            <span className="btn__label">{children}</span>
            {baseIcon && iconPosition === 'right' ? leading(baseIcon) : null}
            {arrow}
          </>
        );
      }
      return (
        <>
          {leading(<StatusGlyph kind={s} />)}
          <span className="btn__label">{statusLabels?.[s] ?? children}</span>
        </>
      );
    };
    const activeIndex = STATES.indexOf(display);
    content = (
      <span className="btn__content btn__stack">
        {STATES.map((s, index) => (
          <span
            key={s}
            className="btn__state"
            data-state={s}
            data-active={index === activeIndex}
            data-pos={index < activeIndex ? 'before' : index > activeIndex ? 'after' : 'active'}
            aria-hidden={index === activeIndex ? undefined : true}
          >
            {stateContent(s)}
          </span>
        ))}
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
        {arrow}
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
    : busy
      ? (loadingLabel ?? '')
      : showSuccess
        ? successLabel
        : '';

  const classes = cn(
    'btn',
    'state-layer',
    `btn--${variant}`,
    `btn--${size}`,
    !morphEnabled && 'btn--overlay-loader',
    (showSuccess || (morphEnabled && display === 'success')) && 'btn--success',
    className,
  );
  const tail = (
    <>
      {!morphEnabled ? (
        // Legacy `isLoading`: the loader fades in over the (kept in flow, faded) content, so the
        // width never changes. Both directions are transitions on `data-active`.
        <span className="btn__spinner-wrap" data-active={busy} aria-hidden="true">
          <StatusGlyph kind="loading" className="btn__spinner" />
        </span>
      ) : null}
      <span className="sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </>
  );
  const dataStatus = display !== 'idle' ? display : undefined;

  if (useRouter) {
    return (
      <Link
        {...(props as unknown as Omit<ComponentProps<typeof Link>, 'to'>)}
        to={linkUrl}
        replace={replace}
        state={state}
        onClick={onClick as unknown as MouseEventHandler<HTMLAnchorElement>}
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
        onClick={onClick as unknown as MouseEventHandler<HTMLAnchorElement>}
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
      disabled={disabled || href !== undefined}
      {...props}
      // Busy is `aria-disabled`, not `disabled`: the button keeps keyboard focus (and its
      // announcement) while the action runs, and the click is swallowed.
      aria-disabled={busy || props['aria-disabled'] || undefined}
      onClick={(event) => {
        if (busy) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      className={classes}
      aria-busy={busy || undefined}
      data-status={dataStatus}
    >
      {content}
      {tail}
    </button>
  );
}
