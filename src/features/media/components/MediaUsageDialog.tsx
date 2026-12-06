import type { ReactNode } from 'react';
import { EmptyState, ErrorState, Icon, Modal, Spinner } from '@/shared/components';
import type { IconName } from '@/shared/components';
import { useMediaUsage } from '../hooks/useMedia';
import type { MediaUsageDto, MediaUsageOwnerType } from '../types';

const OWNER_LABEL: Record<MediaUsageOwnerType, string> = {
  course: 'Course',
  module: 'Module',
  lab: 'Lab',
  lesson: 'Lesson',
};

const OWNER_ICON: Record<MediaUsageOwnerType, IconName> = {
  course: 'course',
  module: 'module',
  lab: 'lab',
  lesson: 'lesson',
};

const ROLE_LABEL: Record<MediaUsageDto['role'], string> = {
  deck: 'Deck',
  video: 'Video',
  attachment: 'Attachment',
};

/** Usage rows of one file: where it is attached or used. */
export function UsageList({ usages }: { usages: MediaUsageDto[] }) {
  if (usages.length === 0) {
    return <p className="text-sm text-muted">This file is not used anywhere.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-paper-line rounded-lg border border-paper-line">
      {usages.map((usage) => (
        <li
          key={`${usage.ownerType}-${usage.ownerId}-${usage.role}`}
          className="flex items-center gap-3 px-3 py-2 text-sm"
        >
          <Icon name={OWNER_ICON[usage.ownerType]} size={16} className="shrink-0 text-muted" />
          <span className="min-w-0 flex-1 truncate">
            {usage.ownerTitle ?? `${OWNER_LABEL[usage.ownerType]} #${usage.ownerId}`}
          </span>
          <span className="shrink-0 text-xs text-muted">
            {OWNER_LABEL[usage.ownerType]} · {ROLE_LABEL[usage.role]}
          </span>
        </li>
      ))}
    </ul>
  );
}

export interface MediaUsageDialogProps {
  fileId: number | null;
  fileName: string;
  onClose: () => void;
}

/** Fetches and lists the owners of one media file. */
export function MediaUsageDialog({ fileId, fileName, onClose }: MediaUsageDialogProps) {
  const open = fileId !== null;
  const usageQuery = useMediaUsage(fileId ?? 0, open);

  let body: ReactNode;
  if (usageQuery.isPending) {
    body = (
      <div className="flex justify-center py-8">
        <Spinner />
      </div>
    );
  } else if (usageQuery.isError) {
    body = <ErrorState error={usageQuery.error} onRetry={() => void usageQuery.refetch()} />;
  } else if (usageQuery.data.length === 0) {
    body = <EmptyState title="Not in use" icon="file" message="Nothing references this file." />;
  } else {
    body = <UsageList usages={usageQuery.data} />;
  }

  return (
    <Modal open={open} onClose={onClose} title={`Usage: ${fileName}`} size="md">
      {body}
    </Modal>
  );
}
