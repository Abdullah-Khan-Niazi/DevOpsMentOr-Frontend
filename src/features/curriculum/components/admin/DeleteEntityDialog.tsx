import { useState } from 'react';
import { ConfirmDialog } from '@/shared/components';
import { getErrorCode, getErrorMessage, getStatusCode } from '@/shared/services/apiError';

// Delete confirmation for curriculum entities. When the server refuses the delete
// because the entity is in use (learner data, assignments, lab or question usage),
// the dialog shows the server's reason and offers the non-destructive alternative.
// The delete hooks do not toast their errors, so this dialog owns all delete feedback:
// a refusal and every other failure are shown inline in the dialog, which stays open.

const BLOCKING_CODE_SUFFIXES = [
  '_HAS_LEARNER_DATA',
  'COURSE_ASSIGNED',
  'LAB_IN_USE',
  'QUESTION_HAS_ANSWERS',
] as const;

export interface DeleteEntityDialogProps {
  open: boolean;
  /** Lower-case noun for the entity, for example "module". */
  entityLabel: string;
  /** `remove` detaches the entity from its parent (it stays elsewhere); default is a real delete. */
  mode?: 'delete' | 'remove';
  onConfirm: () => Promise<void>;
  onClose: () => void;
  /**
   * Shown after a refusal, for example "Archive instead". A returned promise
   * keeps the button loading; on success the dialog closes, on failure the
   * reason is shown in the dialog and it stays open.
   */
  insteadAction?: { label: string; onClick: () => void | Promise<void> };
}

function isBlockingError(error: unknown): boolean {
  const code = getErrorCode(error);
  return code !== null && BLOCKING_CODE_SUFFIXES.some((suffix) => code.endsWith(suffix));
}

/** Time the "Deleted" button label stays visible before the dialog closes. */
const CLOSE_DELAY_MS = 700;

function failureText(error: unknown, action: string): string {
  const status = getStatusCode(error);
  const where = status === null ? '' : ` (error ${status})`;
  return `${action} failed${where}: ${getErrorMessage(error)} Check your connection and try again.`;
}

export function DeleteEntityDialog({
  open,
  entityLabel,
  mode = 'delete',
  onConfirm,
  onClose,
  insteadAction,
}: DeleteEntityDialogProps) {
  const removing = mode === 'remove';
  const [insteadBusy, setInsteadBusy] = useState(false);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(open);

  // Each time the dialog closes, forget the previous refusal or failure.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (!open) {
      setBlockedMessage(null);
      setFailure(null);
    }
  }

  async function handleConfirm() {
    setFailure(null);
    await onConfirm();
    window.setTimeout(onClose, CLOSE_DELAY_MS);
  }

  function handleError(error: unknown) {
    if (isBlockingError(error)) {
      setBlockedMessage(getErrorMessage(error));
    } else {
      setFailure(failureText(error, `${removing ? 'Removing' : 'Deleting'} the ${entityLabel}`));
    }
  }

  async function handleInstead() {
    if (!insteadAction) return;
    setInsteadBusy(true);
    setFailure(null);
    try {
      await insteadAction.onClick();
      onClose();
    } catch (error) {
      setFailure(failureText(error, insteadAction.label));
    } finally {
      setInsteadBusy(false);
    }
  }

  const message =
    blockedMessage ??
    (removing
      ? `This removes the ${entityLabel} from this module. The ${entityLabel} itself stays in its library and can be added again.`
      : `This permanently deletes the ${entityLabel}. This cannot be undone.`);

  return (
    <ConfirmDialog
      open={open}
      title={removing ? `Remove ${entityLabel} from module?` : `Delete ${entityLabel}?`}
      message={message}
      consequence={failure ?? undefined}
      confirmLabel={removing ? 'Remove' : 'Delete'}
      statusLabels={
        removing
          ? { loading: 'Removing…', success: 'Removed', error: "Couldn't remove, retry" }
          : { loading: 'Deleting…', success: 'Deleted', error: "Couldn't delete, retry" }
      }
      tone="danger"
      onCancel={onClose}
      onConfirm={handleConfirm}
      onError={handleError}
      secondaryAction={
        blockedMessage !== null && insteadAction
          ? {
              label: insteadAction.label,
              isLoading: insteadBusy,
              onClick: () => {
                void handleInstead();
              },
            }
          : undefined
      }
    />
  );
}
