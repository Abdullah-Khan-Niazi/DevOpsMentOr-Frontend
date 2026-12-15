import { formatDate, formatDateTime } from '@/shared/utils';
import '../styles/email-templates-admin.css';
import { useMemo, useState } from 'react';
import {
  Button,
  type ButtonStatus,
  Checkbox,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  InlineAlert,
  IconButton,
  Input,
  NotionPage,
  NotionTitle,
  Pagination,
  PropertyList,
  SearchInput,
  Select,
  Textarea,
  toast,
  type DataTableColumn,
} from '@/shared/components';
import { useClientTable } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminEmailTemplatesSkeleton } from './AdminEmailTemplatesSkeleton';
import { useAdminEmailTemplates, useEmailTemplatePreview } from '../hooks/useAdminEmailTemplates';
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
  const { query, update, testSend } = useAdminEmailTemplates();
  const [editing, setEditing] = useState<EmailTemplateDto | null>(null);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [subjectError, setSubjectError] = useState<string | undefined>(undefined);
  const [bodyError, setBodyError] = useState<string | undefined>(undefined);
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');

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

  const draft = useMemo(
    () => (edit ? { subject: edit.subject, bodyHtml: edit.bodyHtml, bodyText: edit.bodyText } : {}),
    [edit?.subject, edit?.bodyHtml, edit?.bodyText], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const livePreview = useEmailTemplatePreview(editing ? editing.templateId : null, draft);
  const missingPlaceholders =
    editing && edit
      ? editing.requiredPlaceholders.filter((token) => !edit.bodyHtml.includes(token))
      : [];

  const handleTestSend = () => {
    if (!editing) return;
    testSend.mutate(editing.templateId, {
      onSuccess: (result) =>
        toast.success(
          result.delivered
            ? `Test email sent to ${result.sentTo}.`
            : `Mail is not configured here, so the test for ${result.sentTo} was written to the server log.`,
        ),
      onError: (error) =>
        toast.error(getErrorMessage(error, 'Could not send the test email. Try again.')),
    });
  };

  const needle = search.trim().toLowerCase();
  const filtersActive = needle !== '' || activeFilter !== '';
  const allTemplates = query.data ?? [];
  const visibleTemplates = allTemplates.filter(
    (template) =>
      (needle === '' ||
        template.name.toLowerCase().includes(needle) ||
        template.templateKey.toLowerCase().includes(needle) ||
        template.subject.toLowerCase().includes(needle)) &&
      (activeFilter === '' || template.isActive === (activeFilter === 'active')),
  );

  const columns: DataTableColumn<EmailTemplateDto>[] = [
    {
      id: 'name',
      header: 'Template',
      sortValue: (t) => t.name.toLowerCase(),
      render: (t) => (
        <>
          <div className="font-medium text-card-foreground">{t.name}</div>
          <div className="font-mono text-xs text-muted">{t.templateKey}</div>
        </>
      ),
    },
    {
      id: 'trigger',
      header: 'Sent when',
      hideBelow: 'md',
      muted: true,
      sortValue: (t) => (t.trigger ?? '').toLowerCase(),
      render: (t) => t.trigger ?? '-',
    },
    {
      id: 'placeholders',
      header: 'Placeholders',
      hideBelow: 'xl',
      muted: true,
      className: 'font-mono text-xs',
      render: (t) => (t.placeholders?.length ? t.placeholders.join(', ') : '-'),
    },
    {
      id: 'status',
      header: 'Status',
      hideBelow: 'sm',
      nowrap: true,
      sortValue: (t) => (t.isActive ? 1 : 0),
      render: (t) => (t.critical ? 'Always on' : t.isActive ? 'Active' : 'Inactive'),
    },
    {
      id: 'updatedAt',
      header: 'Updated',
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      sortValue: (t) => new Date(t.updatedAt).getTime(),
      render: (t) => formatDate(t.updatedAt),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (t) => (
        <IconButton icon="edit" label={`Edit ${t.name}`} onClick={() => startEdit(t)} />
      ),
    },
  ];

  const table = useClientTable(visibleTemplates, columns, {
    resetKey: `${needle}|${activeFilter}`,
  });

  return (
    <NotionPage>
      <NotionTitle icon="email" title="Email templates" />

      {query.isError ? (
        <ErrorState
          title="Could not load templates"
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : query.isLoading ? (
        <AdminEmailTemplatesSkeleton />
      ) : allTemplates.length === 0 ? (
        <EmptyState icon="email" title="No email templates" />
      ) : (
        <section className="grid gap-4" aria-label="Templates">
          <DataToolbar>
            <SearchInput
              label="Search templates"
              size="sm"
              className="min-w-0 flex-1 basis-56"
              value={search}
              onValueChange={setSearch}
            />
            <Select
              aria-label="Filter by status"
              size="sm"
              inline
              value={activeFilter}
              onChange={(e) => setActiveFilter(e.target.value)}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]}
              placeholder="All statuses"
            />
            {filtersActive ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setActiveFilter('');
                }}
              >
                Reset
              </Button>
            ) : null}
          </DataToolbar>
          {visibleTemplates.length === 0 ? (
            <EmptyState icon="search" title="No templates match" />
          ) : (
            <>
              <DataTable
                label="Email templates"
                rows={table.rows}
                rowKey={(t) => t.templateId}
                columns={table.columns}
                sort={table.sort}
              />
              <Pagination {...table.pagination} />
            </>
          )}
        </section>
      )}

      <Drawer
        open={editing !== null && edit !== null}
        onClose={() => {
          setEditing(null);
          setEdit(null);
        }}
        title={editing ? `Edit ${editing.name}` : 'Edit template'}
        size="xl"
        busy={update.isPending}
        dirty={
          editing !== null &&
          edit !== null &&
          saveStatus === 'idle' &&
          (edit.subject !== editing.subject ||
            edit.bodyHtml !== editing.bodyHtml ||
            edit.bodyText !== (editing.bodyText ?? '') ||
            edit.isActive !== editing.isActive)
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              onClick={handleTestSend}
              isLoading={testSend.isPending}
              disabled={edit !== null && editing !== null && edit.bodyHtml !== editing.bodyHtml}
              title="Sends the saved version to your own email address"
            >
              Send test to me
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
        }
      >
        {editing && edit ? (
          <div className="email-templates-admin-page__split">
            <div className="grid min-w-0 content-start gap-4">
              <PropertyList
                items={[
                  {
                    label: 'Key',
                    icon: 'key',
                    value: <span className="font-mono text-xs">{editing.templateKey}</span>,
                  },
                  {
                    label: 'Placeholders',
                    icon: 'code',
                    value: editing.placeholders?.length ? (
                      <span className="font-mono text-xs [overflow-wrap:anywhere]">
                        {editing.placeholders
                          .map((p) => `{{${p.replace(/[{}]/g, '')}}}`)
                          .join('  ')}
                      </span>
                    ) : (
                      <span className="text-muted">None</span>
                    ),
                  },
                  {
                    label: 'Sent when',
                    icon: 'send',
                    value: editing.trigger ?? (
                      <span className="text-muted">Not sent automatically</span>
                    ),
                  },
                  {
                    label: 'Last edited',
                    icon: 'history',
                    value: formatDateTime(editing.updatedAt),
                  },
                ]}
              />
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
                rows={14}
                value={edit.bodyHtml}
                error={bodyError}
                onChange={(event) => {
                  setEdit({ ...edit, bodyHtml: event.target.value });
                  setBodyError(undefined);
                }}
              />
              <Textarea
                label="Plain-text body"
                rows={5}
                value={edit.bodyText}
                onChange={(event) => setEdit({ ...edit, bodyText: event.target.value })}
              />
              {editing.critical ? (
                <InlineAlert tone="info">
                  Sign-in and invitations depend on this email, so it cannot be switched off. The
                  HTML body must keep {editing.requiredPlaceholders.join(', ')}.
                </InlineAlert>
              ) : null}
              <Checkbox
                label="Active (dispatchable)"
                disabled={editing.critical}
                checked={edit.isActive}
                onChange={(event) => setEdit({ ...edit, isActive: event.target.checked })}
              />
              {missingPlaceholders.length > 0 ? (
                <InlineAlert tone="warning">
                  The HTML body no longer contains {missingPlaceholders.join(', ')}. This email
                  needs it, so the template will not save until it is back.
                </InlineAlert>
              ) : null}
              {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}
            </div>

            <section
              className="email-templates-admin-page__render"
              aria-label="Rendered email, updates as you type"
            >
              <p className="email-templates-admin-page__render-label">
                Rendered email
                <span aria-live="polite">{livePreview.isFetching ? ' updating…' : ''}</span>
              </p>
              {livePreview.isError ? (
                <InlineAlert tone="error">
                  {getErrorMessage(livePreview.error, 'Could not render the email.')}
                </InlineAlert>
              ) : livePreview.data ? (
                <>
                  <p className="email-templates-admin-page__preview-subject">
                    {livePreview.data.subject}
                  </p>
                  <iframe
                    className="email-templates-admin-page__preview-html"
                    title="Rendered email"
                    sandbox=""
                    srcDoc={livePreview.data.bodyHtml}
                  />
                </>
              ) : (
                <p className="text-sm text-muted">Rendering…</p>
              )}
            </section>
          </div>
        ) : null}
      </Drawer>
    </NotionPage>
  );
}

export default AdminEmailTemplatesPage;
