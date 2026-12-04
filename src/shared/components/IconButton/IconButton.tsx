import { type ButtonHTMLAttributes, type Ref } from 'react';
import { Icon, type IconName } from '@/shared/components/Icon';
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
  ref?: Ref<HTMLButtonElement>;
}

/** Icon-only control with the shared state layer (see IconButton.css). */
export function IconButton({
  icon,
  label,
  size = 'md',
  tone = 'default',
  isLoading = false,
  pressed,
  selected = false,
  filled = false,
  showTooltip = true,
  tooltipSide = 'bottom',
  disabled,
  className,
  type = 'button',
  ref,
  ...props
}: IconButtonProps) {
  const isSelected = Boolean(pressed) || selected;
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      aria-busy={isLoading || undefined}
      data-selected={selected ? 'true' : undefined}
      data-tooltip={showTooltip ? label : undefined}
      data-tooltip-side={showTooltip && tooltipSide === 'top' ? 'top' : undefined}
      disabled={disabled || isLoading}
      className={cn(
        'icon-btn',
        'state-layer',
        `icon-btn--${size}`,
        tone === 'danger' && 'icon-btn--danger',
        showTooltip && 'has-tooltip',
        className,
      )}
      {...props}
    >
      {isLoading ? (
        <span className="spin-ring icon-btn__spinner" aria-hidden="true" />
      ) : (
        <Icon name={icon} size={size === 'sm' ? 18 : 20} filled={filled} selected={isSelected} />
      )}
    </button>
  );
}
