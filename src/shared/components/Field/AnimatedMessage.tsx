import { useState, type ReactNode } from 'react';
import { usePresence } from '@/shared/components/Overlay';
import { cn } from '@/shared/utils';
import './Field.css';

/** Matches the CSS exit duration (`--motion-sheet-exit`). */
const EXIT_MS = 200;

interface AnimatedMessageProps {
  id?: string;
  message?: ReactNode | null;
  className?: string;
  /** Leading node (an icon). */
  leading?: ReactNode;
  role?: 'alert' | 'status';
}

/**
 * Message line under a field. Slides in (height animates through a grid-rows transition, so the
 * fields below glide instead of jumping), keeps its text while it leaves, and swaps between
 * texts with a short fade. Renders nothing while empty and fully closed.
 */
export function AnimatedMessage({ id, message, className, leading, role }: AnimatedMessageProps) {
  const open = Boolean(message);
  const { mounted, closing } = usePresence(open, EXIT_MS);
  const [shown, setShown] = useState<ReactNode>(message ?? null);
  if (open && message !== shown) setShown(message);

  if (!mounted || !shown) return null;
  return (
    <div className="field-message" data-state={closing ? 'closed' : 'open'}>
      <div className="field-message__clip">
        <p id={id} role={role} className={cn('field-message__text', className)}>
          {leading}
          <span key={typeof shown === 'string' ? shown : undefined} className="field-message__copy">
            {shown}
          </span>
        </p>
      </div>
    </div>
  );
}
