import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/shared/components/Icon';
import { IconButton } from '@/shared/components/IconButton';
import { usePresence } from '@/shared/components/Overlay';
import { cn } from '@/shared/utils';
import './PageBanner.css';

export type PageBannerTone = 'neutral' | 'info' | 'warning' | 'error' | 'success';

const DEFAULT_ICON: Record<PageBannerTone, IconName> = {
  neutral: 'info',
  info: 'info',
  warning: 'warning',
  error: 'error',
  success: 'check-circle',
};

/** Matches the CSS collapse duration. */
const EXIT_MS = 200;

export interface PageBannerProps {
  /** Visibility. The banner collapses smoothly when this turns false. Default true. */
  open?: boolean;
  tone?: PageBannerTone;
  icon?: IconName;
  children: ReactNode;
  /** One action (for example a `Button size="sm"`), shown at the end. */
  action?: ReactNode;
  onDismiss?: () => void;
  /** Stick to the top of the scroll container (default true). */
  sticky?: boolean;
  className?: string;
}

/**
 * Page-level persistent banner for a state of the whole app or page: offline, maintenance,
 * a degraded service, an announcement. Full width, tonal. Not for one-off events (toast) or
 * anything the user must answer (modal).
 */
export function PageBanner({
  open = true,
  tone = 'info',
  icon,
  children,
  action,
  onDismiss,
  sticky = true,
  className,
}: PageBannerProps) {
  const { mounted, closing } = usePresence(open, EXIT_MS);
  if (!mounted) return null;
  return (
    <div
      className={cn(
        'page-banner',
        `page-banner--${tone}`,
        sticky && 'page-banner--sticky',
        className,
      )}
      data-state={closing ? 'closed' : 'open'}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
    >
      <div className="page-banner__clip">
        <div className="page-banner__row">
          <Icon name={icon ?? DEFAULT_ICON[tone]} size={16} className="page-banner__icon" />
          <span className="page-banner__message">{children}</span>
          {action ? <span className="page-banner__action">{action}</span> : null}
          {onDismiss ? (
            <IconButton
              icon="x"
              label="Dismiss banner"
              size="sm"
              showTooltip={false}
              onClick={onDismiss}
              className="page-banner__dismiss"
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
