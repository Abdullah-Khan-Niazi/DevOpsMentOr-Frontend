import { formatDate, formatDateTime } from '@/shared/utils';
import '../styles/announcements-admin.css';
import { useState } from 'react';
import {
  Checkbox,
  Clamp,
  Button,
  type ButtonStatus,
  ConfirmDialog,
  DataTable,
  Drawer,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  InlineAlert,
  Input,
  NotionPage,
  NotionTitle,
  Pagination,
  Select,
  Textarea,
  ToggleBlock,
  toast,
  type DataTableColumn,
} from '@/shared/components';
import { mutationStatus } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminAnnouncementsSkeleton } from './AdminAnnouncementsSkeleton';
import { useAdminAnnouncements } from '../hooks/useAdminAnnouncements';
import type { AdminAnnouncementDto, AnnouncementPriority, AnnouncementType } from '../types';

// SCR-F8-09: admin announcement publishing - draft form plus a list with
// update/publish actions. Every mutation writes an audit row server-side.

const ANNOUNCEMENT_TYPES: AnnouncementType[] = [
  'general',
  'maintenance',
  'feature',
  'security',
  'event',
];
const PRIORITIES: AnnouncementPriority[] = ['low', 'medium', 'high', 'critical'];

const TYPE_LABEL: Record<AnnouncementType, string> = {
  general: 'General',
  maintenance: 'Maintenance',
  feature: 'Feature',
  security: 'Security',
  event: 'Event',
};

const PRIORITY_LABEL: Record<AnnouncementPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

const TYPE_OPTIONS = ANNOUNCEMENT_TYPES.map((type) => ({ value: type, label: TYPE_LABEL[type] }));
const PRIORITY_OPTIONS = PRIORITIES.map((value) => ({
  value,
  label: PRIORITY_LABEL[value],
}));

export function AdminAnnouncementsPage() {
  const [page, setPage] = useState(1);
  const { query, create, update, publish, unpublish, remove } = useAdminAnnouncements(page);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [announcementType, setAnnouncementType] = useState<AnnouncementType>('general');
  const [priority, setPriority] = useState<AnnouncementPriority>('medium');
  const [expiresAt, setExpiresAt] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [titleError, setTitleError] = useState<string | undefined>(undefined);
  const [contentError, setContentError] = useState<string | undefined>(undefined);
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingPublish, setPendingPublish] = useState<AdminAnnouncementDto | null>(null);
  const [sendEmail, setSendEmail] = useState(false);
  const [pendingUnpublish, setPendingUnpublish] = useState<AdminAnnouncementDto | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminAnnouncementDto | null>(null);

  const resetForm = () => {
    setTitleError(undefined);
    setContentError(undefined);
    setSaveError(null);
    setSaveStatus('idle');
    setTitle('');
    setContent('');
    setAnnouncementType('general');
    setPriority('medium');
    setExpiresAt('');
    setEditingId(null);
  };

  const openComposer = () => {
    resetForm();
    setComposerOpen(true);
  };

  const startEdit = (announcement: AdminAnnouncementDto) => {
    setEditingId(announcement.announcementId);
    setTitle(announcement.title);
    setContent(announcement.content);
    setAnnouncementType(announcement.announcementType);
    setPriority(announcement.priority);
    setExpiresAt(announcement.expiresAt ? announcement.expiresAt.slice(0, 16) : '');
    setTitleError(undefined);
    setContentError(undefined);
    setSaveError(null);
    setSaveStatus('idle');
    setComposerOpen(true);
  };

  const handleSubmit = () => {
    const titleLength = title.trim().length;
    const contentLength = content.trim().length;
    const titleProblem =
      titleLength < 3
        ? `Title needs ${3 - titleLength} more ${3 - titleLength === 1 ? 'character' : 'characters'} (3 minimum)`
        : undefined;
    const contentProblem =
      contentLength < 5
        ? `Content needs ${5 - contentLength} more ${5 - contentLength === 1 ? 'character' : 'characters'} (5 minimum)`
        : undefined;
    setTitleError(titleProblem);
    setContentError(contentProblem);
    if (titleProblem || contentProblem) return;
    setSaveError(null);
    const payload = {
      title: title.trim(),
      content: content.trim(),
      announcementType,
      priority,
      expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
    };
    const onError = (error: unknown, fallback: string) => {
      setSaveStatus('error');
      setSaveError(getErrorMessage(error, fallback));
    };
    if (editingId !== null) {
      update.mutate(
        { announcementId: editingId, payload },
        {
          onSuccess: () => setSaveStatus('success'),
          onError: (error) => onError(error, 'The announcement was not updated. Try again.'),
        },
      );
    } else {
      create.mutate(payload, {
        onSuccess: () => setSaveStatus('success'),
        onError: (error) => onError(error, 'The draft was not created. Try again.'),
      });
    }
  };

  // Publishing sends the announcement to users, so it is confirmed first.
  const confirmPublish = (): Promise<void> => {
    if (!pendingPublish) return Promise.resolve();
    const { announcementId, title: publishTitle } = pendingPublish;
    return publish.mutateAsync({ announcementId, sendEmail }).then((result) => {
      setPendingPublish(null);
      toast.success(
        result.emailRecipients === null
          ? `"${publishTitle}" published.`
          : `"${publishTitle}" published. Emailing ${result.emailRecipients} ${result.emailRecipients === 1 ? 'person' : 'people'}.`,
      );
    });
  };

  const confirmUnpublish = (): Promise<void> => {
    if (!pendingUnpublish) return Promise.resolve();
    const { announcementId, title: name } = pendingUnpublish;
    return unpublish.mutateAsync(announcementId).then(() => {
      setPendingUnpublish(null);
      toast.success(`"${name}" is a draft again.`);
    });
  };

  const confirmDelete = (): Promise<void> => {
    if (!pendingDelete) return Promise.resolve();
    const { announcementId, title: name } = pendingDelete;
    return remove.mutateAsync(announcementId).then(() => {
      setPendingDelete(null);
      toast.success(`"${name}" deleted.`);
    });
  };

  const columns: DataTableColumn<AdminAnnouncementDto>[] = [
    {
      id: 'title',
      header: 'Announcement',
      sortValue: (a) => a.title.toLowerCase(),
      render: (a) => (
        <>
          <div className="font-medium text-card-foreground">{a.title}</div>
          <Clamp lines={2} className="text-xs text-muted">
            {a.content}
          </Clamp>
        </>
      ),
    },
    {
      id: 'type',
      header: 'Type',
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      sortValue: (a) => a.announcementType,
      render: (a) => TYPE_LABEL[a.announcementType],
    },
    {
      id: 'priority',
      header: 'Priority',
      hideBelow: 'md',
      nowrap: true,
      muted: true,
      sortValue: (a) => PRIORITIES.indexOf(a.priority),
      render: (a) => PRIORITY_LABEL[a.priority],
    },
    {
      id: 'status',
      header: 'Status',
      nowrap: true,
      sortValue: (a) => (a.isPublished ? 1 : 0),
      render: (a) => (
        <span
          className="announcements-admin-page__item-status"
          data-published={a.isPublished}
          title={a.isPublished ? `Published ${formatDateTime(a.publishedAt)}` : undefined}
        >
          <Icon name={a.isPublished ? 'check-circle' : 'edit'} size={16} />
          {a.isPublished ? 'Published' : 'Draft'}
        </span>
      ),
    },
    {
      id: 'createdAt',
      header: 'Created',
      hideBelow: 'xl',
      nowrap: true,
      muted: true,
      sortValue: (a) => new Date(a.createdAt).getTime(),
      render: (a) => formatDate(a.createdAt),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      nowrap: true,
      render: (a) => (
        <div className="flex items-center justify-end gap-1">
          <IconButton icon="edit" label={`Edit ${a.title}`} onClick={() => startEdit(a)} />
          {!a.isPublished ? (
            <IconButton
              icon="publish"
              label={`Publish ${a.title}`}
              status={
                publish.variables?.announcementId === a.announcementId
                  ? mutationStatus(publish)
                  : 'idle'
              }
              onClick={() => {
                setSendEmail(false);
                setPendingPublish(a);
              }}
            />
          ) : (
            <IconButton
              icon="unpublish"
              label={`Unpublish ${a.title}`}
              status={unpublish.variables === a.announcementId ? mutationStatus(unpublish) : 'idle'}
              onClick={() => setPendingUnpublish(a)}
            />
          )}
          <IconButton
            icon="delete"
            label={`Delete ${a.title}`}
            onClick={() => setPendingDelete(a)}
          />
        </div>
      ),
    },
  ];

  const saving = create.isPending || update.isPending;
  const published = query.data?.data.filter((a) => a.isPublished).length ?? 0;

  return (
    <NotionPage>
      <NotionTitle
        icon="megaphone"
        title="Announcements"
        actions={
          <Button variant="primary" size="sm" iconName="plus" onClick={openComposer}>
            New announcement
          </Button>
        }
      />

      {query.isError ? (
        <ErrorState
          title="Could not load announcements"
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : query.isLoading ? (
        <AdminAnnouncementsSkeleton />
      ) : (
        <ToggleBlock title="All announcements" icon="megaphone" count={query.data?.total}>
          {!query.data || query.data.data.length === 0 ? (
            <EmptyState
              icon="megaphone"
              title="No announcements yet"
              message="Drafts stay private until you publish them."
            />
          ) : (
            <div className="grid gap-3">
              <p className="m-0 text-xs text-muted">
                {published} published and {query.data.data.length - published} drafts on this page.
              </p>
              <DataTable
                label="Announcements"
                rows={query.data.data}
                rowKey={(a) => a.announcementId}
                columns={columns}
                busy={query.isPlaceholderData}
              />
              <Pagination
                page={query.data.page}
                pageSize={query.data.pageSize}
                total={query.data.total}
                totalPages={query.data.totalPages}
                onPageChange={setPage}
                isLoading={query.isPlaceholderData}
              />
            </div>
          )}
        </ToggleBlock>
      )}

      <Drawer
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        title={editingId !== null ? 'Edit announcement' : 'New announcement'}
        size="lg"
        busy={saving}
        dirty={saveStatus === 'idle' && (title.trim() !== '' || content.trim() !== '')}
        footer={(requestClose) => (
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={requestClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              status={saving ? 'loading' : saveStatus}
              statusLabels={{
                loading: 'Saving…',
                success: editingId !== null ? 'Saved' : 'Draft created',
                error: "Couldn't save",
              }}
              onStatusSettled={(settled) => {
                setSaveStatus('idle');
                if (settled === 'success') {
                  setComposerOpen(false);
                  resetForm();
                }
              }}
            >
              {editingId !== null ? 'Save changes' : 'Create draft'}
            </Button>
          </div>
        )}
      >
        <div className="grid gap-4">
          <Input
            label="Title"
            value={title}
            error={titleError}
            onChange={(event) => {
              setTitle(event.target.value);
              setTitleError(undefined);
            }}
            maxLength={120}
          />
          <Textarea
            label="Content"
            rows={6}
            maxLength={2000}
            value={content}
            error={contentError}
            onChange={(event) => {
              setContent(event.target.value);
              setContentError(undefined);
            }}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Type"
              options={TYPE_OPTIONS}
              value={announcementType}
              onChange={(event) => setAnnouncementType(event.target.value as AnnouncementType)}
            />
            <Select
              label="Priority"
              options={PRIORITY_OPTIONS}
              value={priority}
              onChange={(event) => setPriority(event.target.value as AnnouncementPriority)}
            />
          </div>
          <Input
            label="Expires at (optional)"
            type="datetime-local"
            value={expiresAt}
            onChange={(event) => setExpiresAt(event.target.value)}
          />
          <p className="m-0 text-xs text-muted">
            Saving keeps the announcement as a draft. Publish it from the list when it is ready.
          </p>
          {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}
        </div>
      </Drawer>

      <ConfirmDialog
        open={pendingPublish !== null}
        tone="warning"
        title="Publish this announcement?"
        message={
          pendingPublish ? (
            <div className="grid gap-3">
              <span>"{pendingPublish.title}" will be published.</span>
              <Checkbox
                label="Also email it to everyone who has email notifications on"
                checked={sendEmail}
                onChange={(event) => setSendEmail(event.target.checked)}
              />
            </div>
          ) : (
            ''
          )
        }
        consequence={
          sendEmail
            ? 'The announcement becomes visible to users and is emailed once, in the background, to verified accounts that have not turned email off. It is never emailed again if you unpublish and republish.'
            : 'Once published, the announcement is visible to users.'
        }
        confirmLabel="Publish announcement"
        statusLabels={{ loading: 'Publishing…', success: 'Published', error: "Couldn't publish" }}
        onCancel={() => setPendingPublish(null)}
        onConfirm={confirmPublish}
        onError={(error) =>
          toast.error(getErrorMessage(error, 'The announcement was not published. Try again.'))
        }
      />
      <ConfirmDialog
        open={pendingUnpublish !== null}
        tone="warning"
        title="Unpublish this announcement?"
        message={pendingUnpublish ? `"${pendingUnpublish.title}" goes back to a draft.` : ''}
        consequence="Users stop seeing it right away. You can publish it again later."
        confirmLabel="Unpublish"
        statusLabels={{
          loading: 'Unpublishing…',
          success: 'Unpublished',
          error: "Couldn't unpublish",
        }}
        onCancel={() => setPendingUnpublish(null)}
        onConfirm={confirmUnpublish}
        onError={(error) =>
          toast.error(getErrorMessage(error, 'The announcement was not unpublished. Try again.'))
        }
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        tone="danger"
        title="Delete this announcement?"
        message={pendingDelete ? `"${pendingDelete.title}" will be deleted.` : ''}
        consequence="This cannot be undone. Its read history is deleted with it."
        confirmLabel="Delete announcement"
        statusLabels={{ loading: 'Deleting…', success: 'Deleted', error: "Couldn't delete" }}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
        onError={(error) =>
          toast.error(getErrorMessage(error, 'The announcement was not deleted. Try again.'))
        }
      />
    </NotionPage>
  );
}

export default AdminAnnouncementsPage;
