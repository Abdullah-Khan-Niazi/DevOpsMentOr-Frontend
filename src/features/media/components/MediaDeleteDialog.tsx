import { useState } from 'react';
import { Button, ConfirmDialog, Modal, toast } from '@/shared/components';
import { getStatusCode, isApiError } from '@/shared/services/apiError';
import { useDeleteMedia, useMediaUsage } from '../hooks/useMedia';
import type { MediaFileDto } from '../types';
import { UsageList } from './MediaUsageDialog';

export interface MediaDeleteDialogProps {
  /** File to delete; null closes the dialogs. */
  file: MediaFileDto | null;
  onClose: () => void;
}

/** True when the API refused a delete because the file is still referenced (409 MEDIA_IN_USE). */
function isMediaInUse(error: unknown): boolean {
  if (!isApiError(error) || getStatusCode(error) !== 409) return false;
  return error.errors.some((detail) => detail.code === 'MEDIA_IN_USE');
}

/**
 * Delete flow: confirm, then (when the server reports usages) a second dialog
 * listing them with "Remove everywhere and delete" (force).
 */
export function MediaDeleteDialog({ file, onClose }: MediaDeleteDialogProps) {
  const [inUse, setInUse] = useState(false);
  const remove = useDeleteMedia();
  const usageQuery = useMediaUsage(file?.fileId ?? 0, file !== null && inUse);

  const close = () => {
    setInUse(false);
    onClose();
  };

  async function deleteFile(force: boolean) {
    if (!file) return;
    try {
      await remove.mutateAsync({ fileId: file.fileId, force });
      toast.success(`Deleted ${file.fileName}`);
      close();
    } catch (error) {
      if (!force && isMediaInUse(error)) {
        setInUse(true);
        return;
      }
      throw error;
    }
  }

  return (
    <>
      <ConfirmDialog
        open={file !== null && !inUse}
        title="Delete file?"
        message={`Delete ${file?.fileName ?? 'this file'} from storage? This cannot be undone.`}
        confirmLabel="Delete"
        tone="danger"
        statusLabels={{ loading: 'Deleting…', success: 'Deleted' }}
        onConfirm={() => deleteFile(false)}
        onError={(error) => toast.error(error)}
        onCancel={close}
      />
      <Modal
        open={file !== null && inUse}
        onClose={close}
        title="This file is in use"
        closeDisabled={remove.isPending}
        footer={
          <>
            <Button variant="ghost" onClick={close} disabled={remove.isPending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={remove.isPending}
              onClick={() => {
                deleteFile(true).catch((error: unknown) => toast.error(error));
              }}
            >
              Remove everywhere and delete
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted">
            {file?.fileName} is still attached to the items below. Removing it detaches it from
            every item (lesson videos are cleared) and then deletes the object.
          </p>
          {usageQuery.data ? <UsageList usages={usageQuery.data} /> : null}
        </div>
      </Modal>
    </>
  );
}
