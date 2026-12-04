import { useRef, useState, type ReactNode } from 'react';
import { Button, type ButtonStatus, type ButtonStatusLabels } from '@/shared/components/Button';
import { Input } from '@/shared/components/Input';
import { InlineAlert } from '@/shared/components/InlineAlert';
import { Modal } from '@/shared/components/Modal';
import './ConfirmDialog.css';

// Confirmation dialog: the modal channel for attention-demanding decisions.
//   danger   destructive or irreversible (delete org, end environment). Focus starts on Cancel.
//   warning  consequential but recoverable (discard unsaved changes, leave a class).
//   default  a costed or notable action (reveal a hint). Focus starts on the confirm button.
// Optional: consequence text, typed confirmation, an async confirm with transient button status.

export type ConfirmTone = 'danger' | 'warning' | 'default';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** `primary` is the old name of `default` and still works. */
  tone?: ConfirmTone | 'primary';
  /**
   * What will actually happen, stated precisely ("This deletes 3 classes and 120 enrollments.
   * It can't be undone."). Rendered as a tonal alert that matches the tone.
   */
  consequence?: ReactNode;
  /**
   * Typed confirmation: the confirm button stays disabled until the user types exactly this text
   * (for example the organization name). Matching ignores surrounding spaces.
   */
  confirmText?: string;
  /** Label of the typed-confirmation field. Default: `Type "<confirmText>" to confirm`. */
  confirmTextLabel?: string;
  /** Fully controlled loading (mapped to the button's loading status). */
  isLoading?: boolean;
  /**
   * Return a promise to let the dialog show the confirm button's transient status: loading while
   * pending, then success (the button shows its success label) or error (stays open). Reject
   * to report failure; pass `onError` to surface the reason (toast or inline).
   */
  onConfirm: () => void | Promise<unknown>;
  onError?: (error: unknown) => void;
  /** Labels for the async confirm button, for example `{ loading: 'Deleting…', success: 'Deleted' }`. */
  statusLabels?: ButtonStatusLabels;
  onCancel: () => void;
  /** Alternative action, for example "Archive instead" when a delete is refused. */
  secondaryAction?: { label: string; onClick: () => void; isLoading?: boolean };
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone: toneProp = 'danger',
  consequence,
  confirmText,
  confirmTextLabel,
  isLoading = false,
  onCancel,
  onConfirm,
  onError,
  statusLabels,
  secondaryAction,
}: ConfirmDialogProps) {
  const tone: ConfirmTone = toneProp === 'primary' ? 'default' : toneProp;
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const typedRef = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState('');
  const [asyncStatus, setAsyncStatus] = useState<ButtonStatus>('idle');
  const [wasOpen, setWasOpen] = useState(open);

  // A fresh dialog starts empty: clear the typed text and any leftover status on close.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setTyped('');
      setAsyncStatus('idle');
    }
  }

  const needsTyping = confirmText !== undefined && confirmText !== '';
  const typedMatches = !needsTyping || typed.trim() === confirmText;
  const status: ButtonStatus = isLoading ? 'loading' : asyncStatus;
  const busy = status === 'loading' || Boolean(secondaryAction?.isLoading);
  const labels: ButtonStatusLabels = {
    loading: 'Working…',
    success: 'Done',
    error: "Didn't work, try again",
    ...statusLabels,
  };

  const confirm = async () => {
    if (!typedMatches || busy) return;
    let result: unknown;
    try {
      result = onConfirm();
    } catch (error) {
      setAsyncStatus('error');
      onError?.(error);
      return;
    }
    if (!result || typeof (result as Promise<unknown>).then !== 'function') return;
    setAsyncStatus('loading');
    try {
      await result;
      setAsyncStatus('success');
    } catch (error) {
      setAsyncStatus('error');
      onError?.(error);
    }
  };

  const initialFocusRef = needsTyping ? typedRef : tone === 'danger' ? cancelRef : confirmRef;
  const alertTone = tone === 'danger' ? 'error' : tone === 'warning' ? 'warning' : 'info';

  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      closeDisabled={busy}
      initialFocusRef={initialFocusRef}
    >
      {typeof message === 'string' ? (
        <p className="modal-panel__body">{message}</p>
      ) : (
        <div className="modal-panel__body">{message}</div>
      )}
      {consequence ? (
        <InlineAlert tone={alertTone} className="confirm-dialog__consequence">
          {consequence}
        </InlineAlert>
      ) : null}
      {needsTyping ? (
        <div className="confirm-dialog__typed">
          <Input
            ref={typedRef}
            name="confirm-text"
            label={confirmTextLabel ?? `Type "${confirmText}" to confirm`}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && typedMatches) {
                event.preventDefault();
                void confirm();
              }
            }}
            validate={(value) =>
              value.trim() === '' || value.trim() === confirmText
                ? null
                : `Doesn't match yet. Type "${confirmText}" exactly`
            }
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            disabled={busy}
          />
        </div>
      ) : null}
      <div className="modal-panel__actions">
        <Button ref={cancelRef} variant="ghost" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
        {secondaryAction ? (
          <Button
            variant="secondary"
            onClick={secondaryAction.onClick}
            isLoading={secondaryAction.isLoading}
            disabled={isLoading || asyncStatus === 'loading'}
          >
            {secondaryAction.label}
          </Button>
        ) : null}
        <Button
          ref={confirmRef}
          variant={tone === 'danger' ? 'danger' : 'primary'}
          onClick={() => void confirm()}
          status={status}
          statusLabels={labels}
          onStatusSettled={() => setAsyncStatus('idle')}
          disabled={!typedMatches || Boolean(secondaryAction?.isLoading)}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
