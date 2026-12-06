import { useState, type FormEvent } from 'react';
import { Button, Input, Modal, toast } from '@/shared/components';
import { getErrorMessage } from '@/shared/services/apiError';
import { useRenameMedia } from '../hooks/useMedia';
import type { MediaFileDto } from '../types';
import { isValidMediaKey } from '../services/upload';

export interface MediaRenameDialogProps {
  file: MediaFileDto | null;
  onClose: () => void;
}

/**
 * Rename or move: edit the full object key. A key with a new folder moves the
 * object; attachments and lesson videos follow the file (the backend updates them).
 */
export function MediaRenameDialog({ file, onClose }: MediaRenameDialogProps) {
  return (
    <Modal open={file !== null} onClose={onClose} title="Rename or move" footer={null}>
      {file ? <RenameForm key={file.fileId} file={file} onClose={onClose} /> : null}
    </Modal>
  );
}

/** Form state starts from the file each time it mounts (keyed by fileId). */
function RenameForm({ file, onClose }: { file: MediaFileDto; onClose: () => void }) {
  const [key, setKey] = useState(file.key);
  const [error, setError] = useState<string | null>(null);
  const rename = useRenameMedia();

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = key.trim();
    if (next === file.key) {
      onClose();
      return;
    }
    if (!isValidMediaKey(next)) {
      setError(
        'Use letters, numbers, spaces, / and _ . ( ) - only, with no ".." and no trailing "/".',
      );
      return;
    }
    setError(null);
    try {
      await rename.mutateAsync({ fileId: file.fileId, key: next });
      toast.success(`Renamed to ${next}`);
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }

  return (
    <>
      <form id="media-rename-form" onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
        <Input
          label="Object key"
          hint="Include the folder to move the file, for example Slides/Module-1/Linux.pdf"
          className="font-mono"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          error={error ?? undefined}
          autoComplete="off"
        />
      </form>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} disabled={rename.isPending}>
          Cancel
        </Button>
        <Button type="submit" form="media-rename-form" isLoading={rename.isPending}>
          Save
        </Button>
      </div>
    </>
  );
}
