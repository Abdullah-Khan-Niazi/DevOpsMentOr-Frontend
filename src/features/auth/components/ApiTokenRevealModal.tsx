import { Button, CopyButton, Modal } from '@/shared/components';

// ApiTokenRevealModal: one-time raw token display. The raw token cannot be recovered after close,
// so the modal says so. Copy is transient on the button itself (no toast).

interface ApiTokenRevealModalProps {
  open: boolean;
  tokenName: string;
  rawToken: string;
  onClose: () => void;
}

export function ApiTokenRevealModal({
  open,
  tokenName,
  rawToken,
  onClose,
}: ApiTokenRevealModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="API token created">
      <p className="modal-panel__body">
        Copy your token now: for security, it is shown only once and cannot be retrieved again.
      </p>

      <div className="token-reveal">
        <span className="token-reveal__name">{tokenName}</span>
        <code className="token-reveal__value">{rawToken}</code>
        <CopyButton
          value={rawToken}
          variant="text"
          label="Copy token"
          copiedLabel="Copied"
          className="w-full"
        />
      </div>

      <div className="modal-panel__actions">
        <Button type="button" variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
}
