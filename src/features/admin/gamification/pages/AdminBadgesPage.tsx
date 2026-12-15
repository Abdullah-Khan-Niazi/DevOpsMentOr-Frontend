import '../styles/gamification-admin.css';
import { useState } from 'react';
import {
  Button,
  type ButtonStatus,
  Checkbox,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  InlineAlert,
  IconButton,
  Fab,
  Pagination,
  SearchInput,
  Select,
  Textarea,
  type DataTableColumn,
} from '@/shared/components';
import { mutationStatus, useClientTable } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminBadgesSkeleton } from './AdminBadgesSkeleton';
import { useAdminBadges } from '../hooks/useAdminGamification';
import type { BadgeDto, CreateBadgePayload } from '../types';

const BADGE_TYPES: BadgeDto['badgeType'][] = [
  'bronze',
  'silver',
  'gold',
  'platinum',
  'diamond',
  'special',
];

const TRIGGER_TYPES: Array<{
  triggerType: NonNullable<CreateBadgePayload['criteria']>['triggerType'];
  label: string;
}> = [
  { triggerType: 'course_complete', label: 'Course completed' },
  { triggerType: 'lab_complete', label: 'Lab completed' },
  { triggerType: 'achievement_unlock', label: 'Achievement unlocked' },
  { triggerType: 'manual', label: 'Manual award' },
  { triggerType: 'points_threshold', label: 'Points threshold' },
];

interface BadgeDraft {
  badgeName: string;
  slug: string;
  description: string;
  badgeType: BadgeDto['badgeType'];
  iconUrl: string;
  pointsRequired: string;
  isHidden: boolean;
  triggerType: NonNullable<CreateBadgePayload['criteria']>['triggerType'] | '';
  triggerValue: string;
}

const emptyDraft: BadgeDraft = {
  badgeName: '',
  slug: '',
  description: '',
  badgeType: 'bronze',
  iconUrl: '',
  pointsRequired: '0',
  isHidden: false,
  triggerType: '',
  triggerValue: '',
};

function toPayload(draft: BadgeDraft): CreateBadgePayload {
  const payload: CreateBadgePayload = {
    badgeName: draft.badgeName.trim(),
    slug: draft.slug.trim().toLowerCase().replace(/\s+/g, '-'),
    badgeType: draft.badgeType,
    pointsRequired: Number(draft.pointsRequired) || 0,
    isHidden: draft.isHidden,
  };
  if (draft.description.trim()) payload.description = draft.description.trim();
  if (draft.iconUrl.trim()) payload.iconUrl = draft.iconUrl.trim();
  if (draft.triggerType) {
    payload.criteria = {
      triggerType: draft.triggerType,
      triggerValue: parseTriggerValue(draft.triggerValue),
    };
  }
  return payload;
}

function parseTriggerValue(raw: string): Record<string, unknown> {
  if (!raw.trim()) return {};
  const parsed = JSON.parse(raw) as unknown;
  if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
    return parsed as Record<string, unknown>;
  }
  throw new Error('Trigger value must be a valid JSON object.');
}

/** SCR-F7-07: platform-admin badge catalog management. */
export function AdminBadgesPage() {
  const { query, create, update, toggleHidden: hideMutation } = useAdminBadges();
  const [draft, setDraft] = useState<BadgeDraft | null>(null);
  const [editing, setEditing] = useState<BadgeDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>('idle');
  const [formError, setFormError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const openCreate = (): void => {
    setEditing(null);
    setDraft({ ...emptyDraft });
  };

  const openEdit = (badge: BadgeDto): void => {
    setEditing(badge);
    setDraft({
      badgeName: badge.badgeName,
      slug: badge.slug,
      description: badge.description ?? '',
      badgeType: badge.badgeType,
      iconUrl: badge.iconUrl ?? '',
      pointsRequired: String(badge.pointsRequired),
      isHidden: badge.isHidden,
      triggerType: badge.criteria?.triggerType ?? '',
      triggerValue: JSON.stringify(badge.criteria?.triggerValue ?? {}),
    });
  };

  const close = (): void => {
    setFormError(null);
    setSaveStatus('idle');
    setDraft(null);
    setEditing(null);
  };

  const save = (): void => {
    if (!draft) return;
    if (draft.badgeName.trim().length < 3) {
      setFormError('Badge name needs at least 3 characters');
      return;
    }
    if (draft.slug.trim().length < 3) {
      setFormError('Slug needs at least 3 characters, like first-steps');
      return;
    }
    if (!/^[a-z0-9-]+$/.test(draft.slug.trim())) {
      setFormError('Slug can only use lowercase letters, numbers and dashes, like first-steps');
      return;
    }
    setFormError(null);
    let payload: CreateBadgePayload;
    try {
      payload = toPayload(draft);
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, 'The trigger value is not valid JSON, like {"count": 5}'));
      return;
    }
    setSaving(true);
    setSaveStatus('idle');
    const request = editing
      ? update.mutateAsync({ badgeId: editing.badgeId, payload })
      : create.mutateAsync(payload);
    request
      .then(() => setSaveStatus('success'))
      .catch((err: unknown) => {
        setSaveStatus('error');
        setFormError(getErrorMessage(err, 'The badge was not saved. Try again.'));
      })
      .finally(() => setSaving(false));
  };

  const toggleHidden = (badge: BadgeDto): void => {
    setRowError(null);
    hideMutation.mutate(
      { badgeId: badge.badgeId, isHidden: !badge.isHidden },
      {
        onError: (err: unknown) => {
          setRowError(
            getErrorMessage(err, `${badge.badgeName} visibility was not changed. Try again.`),
          );
        },
      },
    );
  };

  const needle = search.trim().toLowerCase();
  const filtersActive = needle !== '' || typeFilter !== '';
  const allBadges = query.data ?? [];
  const visibleBadges = allBadges.filter(
    (badge) =>
      (needle === '' ||
        badge.badgeName.toLowerCase().includes(needle) ||
        badge.slug.toLowerCase().includes(needle)) &&
      (typeFilter === '' || badge.badgeType === typeFilter),
  );

  const columns: DataTableColumn<BadgeDto>[] = [
    {
      id: 'badgeName',
      header: 'Badge',
      sortValue: (badge) => badge.badgeName.toLowerCase(),
      render: (badge) => (
        <>
          <div className="font-medium text-card-foreground">{badge.badgeName}</div>
          <div className="font-mono text-xs text-muted">/{badge.slug}</div>
        </>
      ),
    },
    {
      id: 'badgeType',
      header: 'Type',
      hideBelow: 'sm',
      muted: true,
      sortValue: (badge) => badge.badgeType,
      render: (badge) => badge.badgeType,
    },
    {
      id: 'points',
      header: 'Points',
      hideBelow: 'md',
      className: 'tabular-nums',
      sortValue: (badge) => badge.pointsRequired,
      render: (badge) => badge.pointsRequired,
    },
    {
      id: 'visibility',
      header: 'Visibility',
      hideBelow: 'lg',
      muted: true,
      sortValue: (badge) => (badge.isHidden ? 1 : 0),
      render: (badge) => (badge.isHidden ? 'Hidden' : 'Visible'),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      nowrap: true,
      render: (badge) => (
        <div className="flex items-center justify-end gap-1">
          <IconButton
            icon="edit"
            label={`Edit ${badge.badgeName}`}
            onClick={() => openEdit(badge)}
          />
          <IconButton
            icon={badge.isHidden ? 'visibility' : 'visibility-off'}
            label={badge.isHidden ? `Unhide ${badge.badgeName}` : `Hide ${badge.badgeName}`}
            status={
              hideMutation.variables?.badgeId === badge.badgeId
                ? mutationStatus(hideMutation)
                : 'idle'
            }
            onClick={() => toggleHidden(badge)}
          />
        </div>
      ),
    },
  ];

  const table = useClientTable(visibleBadges, columns, { resetKey: `${needle}|${typeFilter}` });

  if (query.isLoading) {
    return <AdminBadgesSkeleton />;
  }

  const resetFilters = (): void => {
    setSearch('');
    setTypeFilter('');
  };

  return (
    <div className="grid gap-4">
      <Fab actions={[{ id: 'new', label: 'New badge', icon: 'plus', onClick: openCreate }]} />

      {query.isError ? (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : allBadges.length === 0 ? (
        <EmptyState icon="medal" title="No badges configured" />
      ) : (
        <>
          <DataToolbar>
            <SearchInput
              label="Search badges"
              size="sm"
              className="min-w-0 flex-1 basis-56"
              value={search}
              onValueChange={setSearch}
            />
            <Select
              aria-label="Filter by type"
              size="sm"
              inline
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              options={BADGE_TYPES.map((type) => ({ value: type, label: type }))}
              placeholder="All types"
            />
            {filtersActive ? (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Reset
              </Button>
            ) : null}
          </DataToolbar>
          {rowError ? <InlineAlert tone="error">{rowError}</InlineAlert> : null}
          {visibleBadges.length === 0 ? (
            <EmptyState icon="search" title="No badges match" />
          ) : (
            <>
              <DataTable
                label="Badges"
                rows={table.rows}
                rowKey={(badge) => badge.badgeId}
                columns={table.columns}
                sort={table.sort}
              />
              <Pagination {...table.pagination} />
            </>
          )}
        </>
      )}

      {draft ? (
        <Drawer
          open
          onClose={close}
          title={editing ? 'Edit badge' : 'New badge'}
          busy={saving}
          footer={(requestClose) => (
            <>
              <Button variant="ghost" onClick={requestClose} disabled={saving}>
                Cancel
              </Button>
              <Button
                onClick={save}
                status={saving ? 'loading' : saveStatus}
                statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
                onStatusSettled={(settled) => {
                  setSaveStatus('idle');
                  if (settled === 'success') close();
                }}
              >
                {editing ? 'Save changes' : 'Create badge'}
              </Button>
            </>
          )}
        >
          {formError ? <InlineAlert tone="error">{formError}</InlineAlert> : null}
          <div className="gamification-admin__form">
            <div className="gamification-admin__grid">
              <Input
                id="badge-name"
                label="Badge name"
                value={draft.badgeName}
                onChange={(e) => setDraft({ ...draft, badgeName: e.target.value })}
              />
              <Input
                id="badge-slug"
                label="Slug"
                value={draft.slug}
                onChange={(e) =>
                  setDraft({ ...draft, slug: e.target.value.toLowerCase().replace(/\s+/g, '-') })
                }
              />
              <Select
                id="badge-type"
                label="Type"
                value={draft.badgeType}
                onChange={(e) =>
                  setDraft({ ...draft, badgeType: e.target.value as BadgeDto['badgeType'] })
                }
                options={BADGE_TYPES.map((type) => ({ value: type, label: type }))}
              />
              <Input
                id="badge-points"
                label="Points required"
                type="number"
                min={0}
                value={draft.pointsRequired}
                onChange={(e) => setDraft({ ...draft, pointsRequired: e.target.value })}
              />
            </div>
            <Textarea
              id="badge-description"
              label="Description"
              rows={2}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
            <Input
              id="badge-icon-url"
              label="Icon URL"
              placeholder="https://…"
              value={draft.iconUrl}
              onChange={(e) => setDraft({ ...draft, iconUrl: e.target.value })}
            />
            <fieldset className="gamification-admin__section">
              <legend>Award criteria (optional)</legend>
              <Select
                id="badge-trigger-type"
                label="Trigger type"
                value={draft.triggerType}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    triggerType: e.target.value as BadgeDraft['triggerType'],
                  })
                }
                options={[
                  { value: '', label: 'None' },
                  ...TRIGGER_TYPES.map((trigger) => ({
                    value: trigger.triggerType,
                    label: trigger.label,
                  })),
                ]}
              />
              <Textarea
                id="badge-trigger-value"
                label="Trigger value (JSON object)"
                rows={3}
                placeholder='{"count": 1}'
                value={draft.triggerValue}
                onChange={(e) => setDraft({ ...draft, triggerValue: e.target.value })}
              />
            </fieldset>
            <Checkbox
              label="Hidden from learners"
              checked={draft.isHidden}
              onChange={(e) => setDraft({ ...draft, isHidden: e.target.checked })}
            />
          </div>
        </Drawer>
      ) : null}
    </div>
  );
}

export default AdminBadgesPage;
