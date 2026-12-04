import '../styles/announcements-admin.css';
import { useState } from 'react';
import {
  Button,
  type ButtonStatus,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Icon,
  InlineAlert,
  Input,
  PageHeader,
  Select,
  Textarea,
  toast,
} from '@/shared/components';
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

function formatDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString() : '-';
}

export function AdminAnnouncementsPage() {
  const { query, create, update, publish } = useAdminAnnouncements();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [announcementType, setAnnouncementType] = useState<AnnouncementType>('general');
  const [priority, setPriority] = useState<AnnouncementPriority>('medium');
  const [expiresAt, setExpiresAt] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [titleError, setTitleError] = useState<string | undefined>(undefined);
  const [contentError, setContentError] = useState<string | undefined>(undefined);
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingPublish, setPendingPublish] = useState<AdminAnnouncementDto | null>(null);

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

  const startEdit = (announcement: AdminAnnouncementDto) => {
    setEditingId(announcement.announcementId);
    setTitle(announcement.title);
    setContent(announcement.content);
    setAnnouncementType(announcement.announcementType);
    setPriority(announcement.priority);
    setExpiresAt(announcement.expiresAt ? announcement.expiresAt.slice(0, 16) : '');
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
    return publish.mutateAsync(announcementId).then(() => {
      setPendingPublish(null);
      toast.success(`"${publishTitle}" published.`);
    });
  };

  return (
    <div className="announcements-admin-page">
      <PageHeader title="Announcements" />

      <Card className="announcements-admin-page__form">
        <h2 className="announcements-admin-page__form-title">
          {editingId !== null ? 'Edit announcement' : 'New announcement'}
        </h2>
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
          rows={4}
          maxLength={2000}
          value={content}
          error={contentError}
          onChange={(event) => {
            setContent(event.target.value);
            setContentError(undefined);
          }}
        />
        <div className="announcements-admin-page__row">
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
          <Input
            label="Expires at (optional)"
            type="datetime-local"
            value={expiresAt}
            onChange={(event) => setExpiresAt(event.target.value)}
          />
        </div>
        {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}
        <div className="announcements-admin-page__form-actions">
          {editingId !== null ? (
            <Button
              variant="secondary"
              onClick={resetForm}
              disabled={create.isPending || update.isPending}
            >
              Cancel edit
            </Button>
          ) : null}
          <Button
            onClick={handleSubmit}
            status={create.isPending || update.isPending ? 'loading' : saveStatus}
            statusLabels={{
              loading: 'Saving…',
              success: editingId !== null ? 'Saved' : 'Draft created',
              error: "Couldn't save",
            }}
            onStatusSettled={(settled) => {
              setSaveStatus('idle');
              if (settled === 'success') resetForm();
            }}
          >
            {editingId !== null ? 'Save changes' : 'Create draft'}
          </Button>
        </div>
      </Card>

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
        <div className="announcements-admin-page__list enter-stagger">
          {query.data?.length === 0 ? (
            <EmptyState icon="megaphone" title="No announcements yet" />
          ) : null}
          {query.data?.map((announcement) => (
            <Card key={announcement.announcementId} className="announcements-admin-page__item">
              <div className="announcements-admin-page__item-head">
                <h3 className="announcements-admin-page__item-title">{announcement.title}</h3>
                <span
                  className="announcements-admin-page__item-status"
                  data-published={announcement.isPublished}
                >
                  <Icon name={announcement.isPublished ? 'check-circle' : 'edit'} size={16} />
                  {announcement.isPublished ? 'Published' : 'Draft'}
                </span>
              </div>
              <p className="announcements-admin-page__item-content">{announcement.content}</p>
              <p className="announcements-admin-page__item-meta">
                <span>{TYPE_LABEL[announcement.announcementType]}</span>
                <span>{PRIORITY_LABEL[announcement.priority]}</span>
                <span>Created {formatDate(announcement.createdAt)}</span>
                <span>Published {formatDate(announcement.publishedAt)}</span>
              </p>
              <div className="announcements-admin-page__item-actions">
                <Button variant="secondary" size="sm" onClick={() => startEdit(announcement)}>
                  Edit
                </Button>
                {!announcement.isPublished ? (
                  <Button
                    size="sm"
                    onClick={() => setPendingPublish(announcement)}
                    disabled={publish.isPending}
                  >
                    Publish
                  </Button>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={pendingPublish !== null}
        tone="warning"
        title="Publish this announcement?"
        message={pendingPublish ? `"${pendingPublish.title}" will be published.` : ''}
        consequence="Once published, the announcement is visible to users."
        confirmLabel="Publish announcement"
        statusLabels={{ loading: 'Publishing…', success: 'Published', error: "Couldn't publish" }}
        onCancel={() => setPendingPublish(null)}
        onConfirm={confirmPublish}
        onError={(error) =>
          toast.error(getErrorMessage(error, 'The announcement was not published. Try again.'))
        }
      />
    </div>
  );
}

export default AdminAnnouncementsPage;
