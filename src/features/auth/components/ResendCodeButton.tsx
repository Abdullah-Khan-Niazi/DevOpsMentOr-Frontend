import { Button } from '@/shared/components';

interface ResendCodeButtonProps {
  onResend: () => void;
  /** The resend request is in flight. */
  pending: boolean;
  /** The last resend succeeded (flashes "Code sent" once). */
  succeeded?: boolean;
  /** Seconds left before another code can be requested (0 = ready). */
  cooldown: number;
  /** Extra reason to block the action (for example a verification in flight). */
  disabled?: boolean;
  className?: string;
}

/**
 * "Resend code" as a real button: loader + "Sending code…" text swap while the request runs, a
 * "Code sent" confirmation, then a tabular countdown. The button is aria-disabled (never `disabled`),
 * so keyboard focus survives the whole sequence, and its width is fixed so no label swap shifts layout.
 */
export function ResendCodeButton({
  onResend,
  pending,
  succeeded = false,
  cooldown,
  disabled = false,
  className,
}: ResendCodeButtonProps) {
  const blocked = disabled || cooldown > 0;
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      className={['tnum min-w-44', className].filter(Boolean).join(' ')}
      status={pending ? 'loading' : succeeded ? 'success' : 'idle'}
      statusLabels={{ loading: 'Sending code…', success: 'Code sent' }}
      aria-disabled={blocked || undefined}
      onClick={() => {
        if (!blocked && !pending) onResend();
      }}
    >
      {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
    </Button>
  );
}
