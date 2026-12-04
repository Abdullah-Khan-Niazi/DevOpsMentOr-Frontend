import { Button, type ButtonProps } from '@/shared/components/Button';
import { Icon } from '@/shared/components/Icon';
import '@/shared/components/IconButton/IconButton.css';
import { useCopyToClipboard } from '@/shared/hooks/useCopyToClipboard';
import { cn } from '@/shared/utils';
import './CopyButton.css';

export interface CopyButtonProps {
  /** The text that lands on the clipboard. */
  value: string;
  /** Accessible name of the icon variant, and the idle label of the text variant. Default "Copy". */
  label?: string;
  /** `icon` (default): an icon button whose glyph swaps copy -> check. `text`: a Button whose label swaps. */
  variant?: 'icon' | 'text';
  /** Text variant only. */
  buttonVariant?: ButtonProps['variant'];
  size?: 'sm' | 'md';
  /** Label after copying (text variant). Default "Copied". */
  copiedLabel?: string;
  className?: string;
}

/**
 * Copy to clipboard with transient feedback on the button itself: the icon swaps to a check, or
 * the label to "Copied", then returns. No toast.
 */
export function CopyButton({
  value,
  label = 'Copy',
  variant = 'icon',
  buttonVariant = 'secondary',
  size = 'md',
  copiedLabel = 'Copied',
  className,
}: CopyButtonProps) {
  const { copy, status } = useCopyToClipboard();

  if (variant === 'text') {
    return (
      <Button
        variant={buttonVariant}
        size={size}
        iconName="copy"
        status={status}
        statusLabels={{ success: copiedLabel, error: "Couldn't copy" }}
        onClick={() => void copy(value)}
        className={className}
      >
        {label}
      </Button>
    );
  }

  const copied = status === 'success';
  return (
    <button
      type="button"
      className={cn('icon-btn state-layer has-tooltip copy-button', `icon-btn--${size}`, className)}
      aria-label={copied ? copiedLabel : label}
      data-tooltip={copied ? copiedLabel : label}
      data-tooltip-side="bottom"
      data-copied={copied ? 'true' : undefined}
      onClick={() => void copy(value)}
    >
      {/* Both glyphs stay mounted; copy and check swap with a blur + scale crossfade. */}
      <span className="copy-button__glyphs" aria-hidden="true">
        <span className="copy-button__glyph copy-button__glyph--copy">
          <Icon name="copy" size={size === 'sm' ? 18 : 20} />
        </span>
        <span className="copy-button__glyph copy-button__glyph--done">
          <Icon name="check" size={size === 'sm' ? 18 : 20} />
        </span>
      </span>
      <span className="sr-only" aria-live="polite">
        {copied ? copiedLabel : status === 'error' ? "Couldn't copy" : ''}
      </span>
    </button>
  );
}
