import { StatusIcon } from '@/shared/components/StatusIcon';
import { TextSwap } from '@/shared/components/TextSwap';
import { useStatusDisplay, type ActionStatus } from '@/shared/hooks/useStatusDisplay';
import { cn } from '@/shared/utils';
import './SaveStatus.css';

const ORDER: ActionStatus[] = ['idle', 'loading', 'success', 'error'];

export interface SaveStatusProps {
  status: ActionStatus;
  labels?: Partial<Record<ActionStatus, string>>;
  className?: string;
}

/**
 * Inline status for auto-saving fields ("Saving…" -> "Saved"), placed beside a field label or
 * in a form footer. Loader + text swap with reserved width (it never moves its neighbours),
 * loading held >= 300ms, "Saved" clears itself after 1.6s, polite live region.
 *
 * ```tsx
 * <SaveStatus status={mutationStatus(save)} />
 * ```
 */
export function SaveStatus({ status, labels, className }: SaveStatusProps) {
  const display = useStatusDisplay(status);
  const text: Record<ActionStatus, string> = {
    idle: labels?.idle ?? '',
    loading: labels?.loading ?? 'Saving…',
    success: labels?.success ?? 'Saved',
    error: labels?.error ?? 'Couldn’t save',
  };
  return (
    <span className={cn('save-status', className)} data-status={display}>
      <StatusIcon status={display} />
      <TextSwap items={ORDER.map((s) => text[s])} active={ORDER.indexOf(display)} />
      <span className="sr-only" role="status" aria-live="polite">
        {text[display]}
      </span>
    </span>
  );
}
