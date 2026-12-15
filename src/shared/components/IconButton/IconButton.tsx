import { type ButtonHTMLAttributes, type Ref } from 'react';
import { Icon, type IconName } from '@/shared/components/Icon';
import { StatusIcon } from '@/shared/components/StatusIcon';
import { useStatusDisplay, type ActionStatus } from '@/shared/hooks/useStatusDisplay';
import { cn } from '@/shared/utils';
import './IconButton.css';

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: IconName;
  /** Accessible name; also shown as the hover/focus tooltip. */
  label: string;
  size?: 'sm' | 'md';
  tone?: 'default' | 'danger';
  isLoading?: boolean;
  /**
   * Transient state of the action: the glyph cross-fades to a loader (held >= 300ms), a drawn
   * check (success) or a cross (error) and returns to the icon by itself. Wins over `isLoading`.
   */
  status?: ActionStatus;
  /** Polite announcement for assistive tech while `status` is not idle (for example "Saving"). */
  statusLabel?: string;
  /**
   * Toggle state (`aria-pressed`); omit for plain actions. A pressed toggle is "selected":
   * tinted circle, filled accent glyph, and its own hover / press steps.
   */
  pressed?: boolean;
  /**
   * Non-toggle selected look (for example the open panel's trigger). Sets `data-selected`
   * and fills the glyph without announcing a toggle. Prefer `pressed` for real toggles.
   */
  selected?: boolean;
  filled?: boolean;
  /** Set false where a visible label already sits next to the button. */
  showTooltip?: boolean;
  tooltipSide?: 'top' | 'bottom';
  /** `end` right-aligns the tooltip to the button so it is not clipped at a screen edge. */
  tooltipAlign?: 'center' | 'end';
  ref?: Ref<HTMLButtonElement>;
}

/** Icon-only control with the shared state layer (see IconButton.css). */
export function IconButton({
  icon,
  label,
  size = 'md',
  tone = 'default',
  isLoading = false,
  status,
  statusLabel,
  pressed,
  selected = false,
  filled = false,
  showTooltip = true,
  tooltipSide = 'bottom',
  tooltipAlign = 'center',
  disabled,
  className,
  type = 'button',
  ref,
  ...props
}: IconButtonProps) {
  const isSelected = Boolean(pressed) || selected;
  const display = useStatusDisplay(status ?? (isLoading ? 'loading' : 'idle'));
  const busy = display === 'loading';
  const glyphSize = size === 'sm' ? 18 : 20;
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      data-status={display === 'idle' ? undefined : display}
      data-selected={selected ? 'true' : undefined}
      data-tooltip={showTooltip ? label : undefined}
      data-tooltip-side={showTooltip && tooltipSide === 'top' ? 'top' : undefined}
      data-tooltip-align={showTooltip && tooltipAlign === 'end' ? 'end' : undefined}
      disabled={disabled}
      className={cn(
        'icon-btn',
        'state-layer',
        `icon-btn--${size}`,
        tone === 'danger' && 'icon-btn--danger',
        showTooltip && 'has-tooltip',
        className,
      )}
      {...props}
      onClick={(event) => {
        if (busy) {
          event.preventDefault();
          return;
        }
        props.onClick?.(event);
      }}
    >
      <StatusIcon
        status={display}
        label={statusLabel}
        className="icon-btn__status"
        idle={<Icon name={icon} size={glyphSize} filled={filled} selected={isSelected} />}
      />
    </button>
  );
}
