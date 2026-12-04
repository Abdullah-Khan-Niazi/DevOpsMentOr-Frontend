import '../styles/email-templates-admin.css';
import { useState } from 'react';
import {
  Button,
  type ButtonStatus,
  Card,
  Checkbox,
  EmptyState,
  ErrorState,
  InlineAlert,
  Input,
  Modal,
  PageHeader,
  Textarea,
  toast,
} from '@/shared/components';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminEmailTemplatesSkeleton } from './AdminEmailTemplatesSkeleton';
import { useAdminEmailTemplates } from '../hooks/useAdminEmailTemplates';
import type { EmailTemplateDto } from '../types';

// SCR-F8-13: email template editor - subject/body editing with a rendered
// HTML preview modal. Validation: subject min 5 chars, body_html required.

interface EditState {
  subject: string;
  bodyHtml: string;
  bodyText: string;
  isActive: boolean;
}

export function AdminEmailTemplatesPage() {
  const { query, update, preview } = useAdminEmailTemplates();
  const [editing, setEditing] = useState<EmailTemplateDto | null>(null);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [subjectError, setSubjectError] = useState<string | undefined>(undefined);
  const [bodyError, setBodyError] = useState<string | undefined>(undefined);
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const startEdit = (template: EmailTemplateDto) => {
    setSubjectError(undefined);
    setBodyError(undefined);
    setSaveError(null);
    setSaveStatus('idle');
    setEditing(template);
    setEdit({
      subject: template.subject,
      bodyHtml: template.bodyHtml,
      bodyText: template.bodyText ?? '',
      isActive: template.isActive,
    });
  };

  const handleSave = () => {
    if (!editing || !edit) return;
    const subjectLength = edit.subject.trim().length;
    const subjectProblem =
      subjectLength < 5
        ? `Subject needs ${5 - subjectLength} more ${5 - subjectLength === 1 ? 'character' : 'characters'} (5 minimum)`
        : undefined;
    const bodyProblem = edit.bodyHtml.trim() ? undefined : 'Enter the HTML body, like <p>Hello</p>';
    setSubjectError(subjectProblem);
    setBodyError(bodyProblem);
    if (subjectProblem || bodyProblem) return;
    setSaveError(null);
    update.mutate(
      {
        templateId: editing.templateId,
        payload: {
          subject: edit.subject.trim(),
          bodyHtml: edit.bodyHtml,
          bodyText: edit.bodyText.trim() || null,
          isActive: edit.isActive,
        },
      },
      {
        onSuccess: () => setSaveStatus('success'),
        onError: (error) => {
          setSaveStatus('error');
          setSaveError(getErrorMessage(error, 'The template was not saved. Try again.'));
        },
      },
    );
  };

  const handlePreview = () => {
    if (!editing) return;
    preview.mutate(editing.templateId, {
      onSuccess: () => setPreviewOpen(true),
      onError: (error) =>
        toast.error(getErrorMessage(error, 'Could not render the preview. Try again.')),
    });
  };

  return (
    <div className="email-templates-admin-page">
      <PageHeader title="Email templates" />

      {query.isError ? (
        <ErrorState
          title="Could not load templates"
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : query.isLoading ? (
        <AdminEmailTemplatesSkeleton />
      ) : (
        <div className="email-templates-admin-page__list enter-stagger">
          {query.data?.length === 0 ? <EmptyState icon="email" title="No email templates" /> : null}
          {query.data?.map((template) => (
            <Card key={template.templateId} className="email-templates-admin-page__item">
              <div className="email-templates-admin-page__item-head">
                <h3 className="email-templates-admin-page__item-title">{template.name}</h3>
                <span className="email-templates-admin-page__item-key">{template.templateKey}</span>
              </div>
              <p className="email-templates-admin-page__item-subject">
                Subject: {template.subject}
              </p>
              <p className="email-templates-admin-page__item-meta">
                <span>
                  {template.placeholders?.length
                    ? `Placeholders: ${template.placeholders.join(', ')}`
                    : 'No placeholders'}
                </span>
                <span>{template.isActive ? 'Active' : 'Inactive'}</span>
                <span>Updated {new Date(template.updatedAt).toLocaleDateString()}</span>
              </p>
              <div className="email-templates-admin-page__item-actions">
                <Button variant="secondary" size="sm" onClick={() => startEdit(template)}>
                  Edit
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {editing && edit ? (
        <Modal open title={`Edit ${editing.name}`} onClose={() => setEditing(null)}>
          <div className="email-templates-admin-page__editor">
            <Input
              label="Subject"
              value={edit.subject}
              error={subjectError}
              onChange={(event) => {
                setEdit({ ...edit, subject: event.target.value });
                setSubjectError(undefined);
              }}
              maxLength={160}
            />
            <Textarea
              label="HTML body"
              mono
              rows={10}
              value={edit.bodyHtml}
              error={bodyError}
              onChange={(event) => {
                setEdit({ ...edit, bodyHtml: event.target.value });
                setBodyError(undefined);
              }}
            />
            <Textarea
              label="Plain-text body"
              rows={4}
              value={edit.bodyText}
              onChange={(event) => setEdit({ ...edit, bodyText: event.target.value })}
            />
            <Checkbox
              label="Active (dispatchable)"
              checked={edit.isActive}
              onChange={(event) => setEdit({ ...edit, isActive: event.target.checked })}
            />
            {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}
            <div className="email-templates-admin-page__actions">
              <Button variant="secondary" onClick={handlePreview} isLoading={preview.isPending}>
                Preview
              </Button>
              <Button
                onClick={handleSave}
                status={update.isPending ? 'loading' : saveStatus}
                statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
                onStatusSettled={(settled) => {
                  setSaveStatus('idle');
                  if (settled === 'success') {
                    setEditing(null);
                    setEdit(null);
                  }
                }}
              >
                Save template
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      <Modal open={previewOpen} title="Template preview" onClose={() => setPreviewOpen(false)}>
        {preview.data ? (
          <div className="email-templates-admin-page__preview">
            <p className="email-templates-admin-page__preview-subject">{preview.data.subject}</p>
            <iframe
              className="email-templates-admin-page__preview-html"
              title="Email preview"
              sandbox=""
              srcDoc={preview.data.bodyHtml}
            />
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

export default AdminEmailTemplatesPage;
