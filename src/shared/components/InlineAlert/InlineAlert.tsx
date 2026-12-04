import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/shared/components/Icon';
import { IconButton } from '@/shared/components/IconButton';
import { cn } from '@/shared/utils';
import './InlineAlert.css';

export type InlineAlertTone = 'info' | 'warning' | 'error' | 'success';

const ICON_BY_TONE: Record<InlineAlertTone, IconName> = {
  info: 'info',
  warning: 'warning',
  error: 'error',
  success: 'check-circle',
};

export interface InlineAlertProps {
  tone?: InlineAlertTone;
  /** Optional bold first line; `children` is the precise message. */
  title?: ReactNode;
  children: ReactNode;
  /** One action (a `Button variant="ghost" size="sm"` or a link), shown at the end. */
  action?: ReactNode;
  /** Shows a close button that calls this. */
  onDismiss?: () => void;
  /** Override the tone icon. */
  icon?: IconName;
  className?: string;
}

/**
 * Section-level message: a tonal surface with an icon, a precise message and an optional action.
 * It is not a badge or pill and has no border. Use it for what went wrong or needs attention in a
 * whole form or panel ("Couldn't send the invite: the address bounced"), not for a single field
 * (use the field's `error`) and not for something the user must stop and decide (use a modal).
 * Errors are announced assertively (`role="alert"`), the rest politely (`role="status"`).
 */
export function InlineAlert({
  tone = 'info',
  title,
  children,
  action,
  onDismiss,
  icon,
  className,
}: InlineAlertProps) {
  return (
    <div
      className={cn('inline-alert', `inline-alert--${tone}`, className)}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      <Icon
        name={icon ?? ICON_BY_TONE[tone]}
        size={20}
        filled={tone === 'success'}
        className="inline-alert__icon"
      />
      <div className="inline-alert__body">
        {title ? <p className="inline-alert__title">{title}</p> : null}
        <div className="inline-alert__message">{children}</div>
      </div>
      {action ? <div className="inline-alert__action">{action}</div> : null}
      {onDismiss ? (
        <IconButton
          icon="x"
          label="Dismiss"
          size="sm"
          showTooltip={false}
          onClick={onDismiss}
          className="inline-alert__dismiss"
        />
      ) : null}
    </div>
  );
}
