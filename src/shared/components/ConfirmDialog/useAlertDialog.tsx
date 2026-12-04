import { useCallback, useRef, useState, type ReactNode } from 'react';
import './ConfirmDialog.css';
import { Button } from '@/shared/components/Button';
import { Modal } from '@/shared/components/Modal';
import { InlineAlert } from '@/shared/components/InlineAlert';

export interface AlertOptions {
  title: string;
  message: ReactNode;
  /** Visual weight of the consequence line (only shown when `consequence` is set). */
  tone?: 'default' | 'warning' | 'danger';
  /** Precise detail rendered as a tonal alert under the message. */
  consequence?: ReactNode;
  /** The one button. Default "OK". */
  actionLabel?: string;
  /**
   * Whether Esc, the backdrop and the close button dismiss it (default true). Set false for
   * blocking states such as an expired session: only the button resolves it.
   */
  dismissible?: boolean;
}

/**
 * `alert()` as a modal: one message, one button, awaitable.
 *
 * ```tsx
 * const { alert, alertDialog } = useAlertDialog();
 * await alert({ title: 'Session expired', message: 'Sign in again to continue.',
 *               actionLabel: 'Sign in', dismissible: false });
 * navigate(ROUTES.LOGIN);
 * return <>{content}{alertDialog}</>;
 * ```
 */
export function useAlertDialog() {
  const [options, setOptions] = useState<AlertOptions | null>(null);
  const [open, setOpen] = useState(false);
  const resolver = useRef<(() => void) | null>(null);

  const close = useCallback(() => {
    setOpen(false);
    resolver.current?.();
    resolver.current = null;
  }, []);

  const alert = useCallback((next: AlertOptions) => {
    // A second alert replaces the first; the first promise resolves.
    resolver.current?.();
    setOptions(next);
    setOpen(true);
    return new Promise<void>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const dismissible = options?.dismissible ?? true;
  const alertTone =
    options?.tone === 'danger' ? 'error' : options?.tone === 'warning' ? 'warning' : 'info';

  const alertDialog = (
    <Modal
      open={open}
      onClose={close}
      title={options?.title ?? ''}
      size="sm"
      closeDisabled={!dismissible}
    >
      {typeof options?.message === 'string' ? (
        <p className="modal-panel__body">{options.message}</p>
      ) : (
        <div className="modal-panel__body">{options?.message}</div>
      )}
      {options?.consequence ? (
        <InlineAlert tone={alertTone} className="confirm-dialog__consequence">
          {options.consequence}
        </InlineAlert>
      ) : null}
      <div className="modal-panel__actions">
        <Button variant={options?.tone === 'danger' ? 'danger' : 'primary'} onClick={close}>
          {options?.actionLabel ?? 'OK'}
        </Button>
      </div>
    </Modal>
  );

  return { alert, alertDialog };
}
