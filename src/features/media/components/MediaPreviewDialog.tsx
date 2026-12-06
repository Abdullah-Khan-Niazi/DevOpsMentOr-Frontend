import type { ReactNode } from 'react';
import { Button, ErrorState, Modal, Spinner } from '@/shared/components';
import { useMediaPreviewUrl } from '../hooks/useMedia';
import type { MediaFileDto } from '../types';
import { kindOf } from '../utils';

export interface MediaPreviewDialogProps {
  file: MediaFileDto | null;
  onClose: () => void;
}

/** Inline preview: PDF in an iframe, video in a player, images as-is. Other types open in a tab. */
export function MediaPreviewDialog({ file, onClose }: MediaPreviewDialogProps) {
  const open = file !== null;
  const urlQuery = useMediaPreviewUrl(file?.fileId ?? 0, open);
  const kind = file ? kindOf(file.key, file.mimeType) : 'other';
  const url = urlQuery.data?.url;

  let body: ReactNode;
  if (!file) {
    body = null;
  } else if (urlQuery.isPending) {
    body = (
      <div className="flex justify-center py-12">
        <Spinner />
      </div>
    );
  } else if (urlQuery.isError) {
    body = <ErrorState error={urlQuery.error} onRetry={() => void urlQuery.refetch()} />;
  } else if (kind === 'deck') {
    body = (
      <iframe
        title={`Preview of ${file.fileName}`}
        src={url}
        className="h-[70vh] w-full rounded-lg border border-paper-line bg-pearl-100"
      />
    );
  } else if (kind === 'video') {
    body = (
      <video
        controls
        preload="metadata"
        src={url}
        className="max-h-[70vh] w-full rounded-lg bg-black"
      />
    );
  } else if (kind === 'image') {
    body = <img src={url} alt={file.fileName} className="max-h-[70vh] w-full object-contain" />;
  } else {
    body = (
      <p className="text-sm text-muted">
        No inline preview for this file type. Open it in a new tab to view it.
      </p>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={file?.fileName ?? 'Preview'}
      size="lg"
      footer={
        url ? (
          <Button variant="secondary" size="sm" href={url} external iconName="external-link">
            Open in new tab
          </Button>
        ) : null
      }
    >
      {body}
    </Modal>
  );
}
