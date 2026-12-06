import { useState, type ReactNode } from 'react';
import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  LoadingState,
  toast,
} from '@/shared/components';
import { getErrorMessage } from '@/shared/services/apiError';
import { ReorderList } from '@/features/curriculum/components/admin/ReorderList';
import { useContentResourceMutations, useContentResources } from '../hooks/useContentResources';
import type { ContentOwnerType, ContentResourceDto } from '../types';
import { formatBytes } from '../utils';
import { MediaPicker } from './MediaPicker';

export interface ContentOwnerProps {
  ownerType: Extract<ContentOwnerType, 'course' | 'module'>;
  ownerId: number;
  canManage: boolean;
}

/** Title without a trailing extension, used as the default resource title. */
function titleFromFileName(fileName: string): string {
  return fileName.replace(/\.[A-Za-z0-9]+$/, '');
}

/**
 * The single deck of an owner (role `deck`). Change swaps the deck (the old
 * resource is removed, then the new one attached); Remove detaches it. The file
 * itself stays in the media library.
 */
export function DeckSection({
  ownerType,
  ownerId,
  canManage,
  title,
  description,
}: ContentOwnerProps & { title: string; description: string }) {
  const resources = useContentResources(ownerType, ownerId);
  const mutations = useContentResourceMutations(ownerType, ownerId);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const deck = resources.data?.find((resource) => resource.role === 'deck') ?? null;

  async function replaceDeck(fileId: number, fileName: string) {
    setBusy(true);
    try {
      if (deck) await mutations.remove.mutateAsync(deck.resourceId);
      await mutations.attach.mutateAsync({
        fileId,
        role: 'deck',
        title: titleFromFileName(fileName),
        sortOrder: 0,
      });
      toast.success(deck ? 'Deck replaced' : 'Deck attached');
    } catch (error) {
      toast.error(error);
    } finally {
      setBusy(false);
    }
  }

  async function removeDeck() {
    if (!deck) return;
    try {
      await mutations.remove.mutateAsync(deck.resourceId);
      toast.success('Deck removed from this item');
    } catch (error) {
      toast.error(error);
    }
  }

  let body: ReactNode;
  if (resources.isPending) {
    body = <LoadingState label="Loading deck" />;
  } else if (resources.isError) {
    body = <ErrorState error={resources.error} onRetry={() => void resources.refetch()} />;
  } else if (!deck) {
    body = <p className="text-sm text-muted">No deck attached.</p>;
  } else {
    body = (
      <div className="flex items-center gap-3 rounded-lg border border-paper-line px-3 py-2">
        <Icon name="slides" size={18} className="shrink-0 text-muted" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{deck.file.fileName}</div>
          <div className="truncate font-mono text-xs text-muted">
            {deck.file.key ?? '—'} · {formatBytes(deck.file.sizeBytes)}
          </div>
        </div>
        {canManage ? (
          <Button variant="ghost" size="sm" onClick={removeDeck}>
            Remove
          </Button>
        ) : null}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-medium">{title}</h3>
          <p className="text-xs text-muted">{description}</p>
        </div>
        {canManage && !resources.isPending && !resources.isError ? (
          <Button
            variant="secondary"
            size="sm"
            iconName={deck ? 'swap' : 'plus'}
            isLoading={busy}
            onClick={() => setPickerOpen(true)}
          >
            {deck ? 'Change' : 'Choose deck'}
          </Button>
        ) : null}
      </div>
      {body}
      <MediaPicker
        open={pickerOpen}
        kind="deck"
        title={`Choose ${title.toLowerCase()}`}
        onClose={() => setPickerOpen(false)}
        onSelect={(file) => void replaceDeck(file.fileId, file.fileName)}
      />
    </section>
  );
}

/** Attachments (role `attachment`): add from the library, reorder, remove. */
export function AttachmentsSection({ ownerType, ownerId, canManage }: ContentOwnerProps) {
  const resources = useContentResources(ownerType, ownerId);
  const mutations = useContentResourceMutations(ownerType, ownerId);
  const [pickerOpen, setPickerOpen] = useState(false);

  const attachments: ContentResourceDto[] = (resources.data ?? [])
    .filter((resource) => resource.role === 'attachment')
    .sort((a, b) => a.sortOrder - b.sortOrder || a.resourceId - b.resourceId);

  async function addAttachment(fileId: number, fileName: string) {
    try {
      await mutations.attach.mutateAsync({
        fileId,
        role: 'attachment',
        title: fileName,
        sortOrder: attachments.length,
      });
      toast.success('Attachment added');
    } catch (error) {
      toast.error(error);
    }
  }

  async function removeAttachment(resourceId: number) {
    try {
      await mutations.remove.mutateAsync(resourceId);
    } catch (error) {
      toast.error(error);
    }
  }

  async function reorder(nextIds: number[]) {
    const changes = nextIds
      .map((resourceId, index) => ({ resourceId, sortOrder: index }))
      .filter(({ resourceId, sortOrder }) => {
        const current = attachments.find((item) => item.resourceId === resourceId);
        return current !== undefined && current.sortOrder !== sortOrder;
      });
    try {
      await Promise.all(
        changes.map(({ resourceId, sortOrder }) =>
          mutations.update.mutateAsync({ resourceId, input: { sortOrder } }),
        ),
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  let body: ReactNode;
  if (resources.isPending) {
    body = <LoadingState label="Loading attachments" />;
  } else if (resources.isError) {
    body = <ErrorState error={resources.error} onRetry={() => void resources.refetch()} />;
  } else if (attachments.length === 0) {
    body = (
      <EmptyState title="No attachments" icon="file" message="Add files learners can download." />
    );
  } else {
    body = (
      <ReorderList
        ariaLabel="Attachments"
        items={attachments}
        getId={(resource) => resource.resourceId}
        disabled={!canManage}
        onReorder={(nextIds) => void reorder(nextIds.map(Number))}
        renderItem={(resource) => (
          <div className="flex items-center gap-3 py-1">
            <Icon name="file" size={16} className="shrink-0 text-muted" />
            <span className="min-w-0 flex-1 truncate text-sm">{resource.title}</span>
            <span className="shrink-0 text-xs text-muted">
              {formatBytes(resource.file.sizeBytes)}
            </span>
            {canManage ? (
              <IconButton
                icon="x"
                label={`Remove ${resource.title}`}
                size="sm"
                onClick={() => void removeAttachment(resource.resourceId)}
              />
            ) : null}
          </div>
        )}
      />
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-base font-medium">Attachments</h3>
          <p className="text-xs text-muted">Files shown to learners, in this order.</p>
        </div>
        {canManage && !resources.isPending && !resources.isError ? (
          <Button variant="secondary" size="sm" iconName="plus" onClick={() => setPickerOpen(true)}>
            Add attachment
          </Button>
        ) : null}
      </div>
      {body}
      <MediaPicker
        open={pickerOpen}
        kind="any"
        title="Add attachment"
        onClose={() => setPickerOpen(false)}
        onSelect={(file) => void addAttachment(file.fileId, file.fileName)}
      />
    </section>
  );
}
