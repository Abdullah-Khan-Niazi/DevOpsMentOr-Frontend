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
  Switch,
  Textarea,
  type DataTableColumn,
} from '@/shared/components';
import { mutationStatus, useClientTable } from '@/shared/hooks';
import type { SeasonDto } from '@/features/leaderboard/types';
import { getErrorMessage } from '@/shared/services/apiError';
import { requiredMessage } from '@/shared/validation';
import { AdminSeasonsSkeleton } from './AdminSeasonsSkeleton';
import { useAdminSeasons } from '../hooks/useAdminGamification';
import type { CreateSeasonPayload, SeasonContentPayload, UpdateSeasonPayload } from '../types';

interface ContentDraft {
  contentId: string;
  releaseOrder: string;
  isReleased: boolean;
}

interface SeasonDraft {
  seasonName: string;
  seasonNumber: string;
  description: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  content: ContentDraft[];
}

const emptyDraft: SeasonDraft = {
  seasonName: '',
  seasonNumber: '',
  description: '',
  startDate: '',
  endDate: '',
  isActive: true,
  content: [],
};

function toPayload(draft: SeasonDraft): CreateSeasonPayload {
  return {
    seasonName: draft.seasonName.trim(),
    seasonNumber: Number(draft.seasonNumber),
    description: draft.description.trim() || undefined,
    startDate: draft.startDate,
    endDate: draft.endDate,
    isActive: draft.isActive,
  };
}

function toContentPayload(items: ContentDraft[]): SeasonContentPayload[] {
  return items
    .map((item) => ({
      contentType: 'lab' as const,
      contentId: Number(item.contentId),
      releaseOrder: Number(item.releaseOrder) || 0,
      isReleased: item.isReleased,
    }))
    .filter((item) => Number.isInteger(item.contentId) && item.contentId > 0);
}

/** SCR-F7-09: platform-admin season management. */
export function AdminSeasonsPage() {
  const { query, create, update, toggleActive: activeMutation } = useAdminSeasons();
  const [draft, setDraft] = useState<SeasonDraft | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>('idle');
  const [formError, setFormError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');

  const openCreate = (): void => {
    setEditingId(null);
    setDraft({ ...emptyDraft });
  };

  const openEdit = (seasonId: number): void => {
    const season = (query.data ?? []).find((item) => item.seasonId === seasonId);
    if (!season) return;
    setEditingId(seasonId);
    setDraft({
      seasonName: season.seasonName,
      seasonNumber: String(season.seasonNumber),
      description: season.description ?? '',
      startDate: season.startDate,
      endDate: season.endDate,
      isActive: season.isActive,
      content: [],
    });
  };

  const close = (): void => {
    setFormError(null);
    setSaveStatus('idle');
    setDraft(null);
    setEditingId(null);
  };

  const save = (): void => {
    if (!draft) return;
    if (!draft.seasonName.trim()) {
      setFormError(requiredMessage('Season name'));
      return;
    }
    if (!Number.isInteger(Number(draft.seasonNumber)) || Number(draft.seasonNumber) <= 0) {
      setFormError('Season number must be a whole number of 1 or more, like 1');
      return;
    }
    if (!draft.startDate || !draft.endDate) {
      setFormError('Choose both a start date and an end date');
      return;
    }
    if (draft.endDate <= draft.startDate) {
      setFormError('End date must be after the start date. Move it later than the start date');
      return;
    }
    setFormError(null);
    setSaving(true);
    setSaveStatus('idle');
    const payload: CreateSeasonPayload = toPayload(draft);
    const updatePayload: UpdateSeasonPayload =
      editingId !== null
        ? draft.content.length > 0
          ? { ...payload, content: toContentPayload(draft.content) }
          : payload
        : payload;
    const request =
      editingId !== null
        ? update.mutateAsync({ seasonId: editingId, payload: updatePayload })
        : create.mutateAsync(payload);
    request
      .then(() => setSaveStatus('success'))
      .catch((err: unknown) => {
        setSaveStatus('error');
        setFormError(getErrorMessage(err, 'The season was not saved. Try again.'));
      })
      .finally(() => setSaving(false));
  };

  const toggleActive = (seasonId: number): void => {
    const season = (query.data ?? []).find((item) => item.seasonId === seasonId);
    if (!season) return;
    setRowError(null);
    activeMutation.mutate(
      { seasonId, isActive: !season.isActive },
      {
        onError: (err: unknown) => {
          setRowError(getErrorMessage(err, `${season.seasonName} was not updated. Try again.`));
        },
      },
    );
  };

  const addContentRow = (): void => {
    setDraft((current) =>
      current
        ? {
            ...current,
            content: [...current.content, { contentId: '', releaseOrder: '0', isReleased: false }],
          }
        : current,
    );
  };

  const updateContentRow = (index: number, patch: Partial<ContentDraft>): void => {
    setDraft((current) =>
      current
        ? {
            ...current,
            content: current.content.map((row, i) => (i === index ? { ...row, ...patch } : row)),
          }
        : current,
    );
  };

  const removeContentRow = (index: number): void => {
    setDraft((current) =>
      current ? { ...current, content: current.content.filter((_, i) => i !== index) } : current,
    );
  };

  const needle = search.trim().toLowerCase();
  const filtersActive = needle !== '' || activeFilter !== '';
  const allSeasons = query.data ?? [];
  const visibleSeasons = allSeasons.filter(
    (season) =>
      (needle === '' || season.seasonName.toLowerCase().includes(needle)) &&
      (activeFilter === '' || season.isActive === (activeFilter === 'active')),
  );

  const columns: DataTableColumn<SeasonDto>[] = [
    {
      id: 'seasonName',
      header: 'Season',
      sortValue: (season) => season.seasonName.toLowerCase(),
      render: (season) => (
        <>
          <div className="font-medium text-card-foreground">{season.seasonName}</div>
          <div className="font-mono text-xs text-muted">Season {season.seasonNumber}</div>
        </>
      ),
    },
    {
      id: 'startDate',
      header: 'Start',
      hideBelow: 'md',
      nowrap: true,
      muted: true,
      sortValue: (season) => season.startDate,
      render: (season) => season.startDate,
    },
    {
      id: 'endDate',
      header: 'End',
      hideBelow: 'md',
      nowrap: true,
      muted: true,
      sortValue: (season) => season.endDate,
      render: (season) => season.endDate,
    },
    {
      id: 'active',
      header: 'Active',
      sortValue: (season) => (season.isActive ? 1 : 0),
      render: (season) => (
        <Switch
          hideLabel
          label={`Active: ${season.seasonName}`}
          checked={season.isActive}
          status={
            activeMutation.variables?.seasonId === season.seasonId
              ? mutationStatus(activeMutation)
              : 'idle'
          }
          onCheckedChange={() => toggleActive(season.seasonId)}
        />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (season) => (
        <IconButton
          icon="edit"
          label={`Edit ${season.seasonName}`}
          onClick={() => openEdit(season.seasonId)}
        />
      ),
    },
  ];

  const table = useClientTable(visibleSeasons, columns, {
    resetKey: `${needle}|${activeFilter}`,
  });

  if (query.isLoading) {
    return <AdminSeasonsSkeleton />;
  }

  const resetFilters = (): void => {
    setSearch('');
    setActiveFilter('');
  };

  return (
    <div className="grid gap-4">
      <Fab actions={[{ id: 'new', label: 'New season', icon: 'plus', onClick: openCreate }]} />

      {query.isError ? (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : allSeasons.length === 0 ? (
        <EmptyState icon="calendar" title="No seasons yet" />
      ) : (
        <>
          <DataToolbar>
            <SearchInput
              label="Search seasons"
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
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Reset
              </Button>
            ) : null}
          </DataToolbar>
          {rowError ? <InlineAlert tone="error">{rowError}</InlineAlert> : null}
          {visibleSeasons.length === 0 ? (
            <EmptyState icon="search" title="No seasons match" />
          ) : (
            <>
              <DataTable
                label="Seasons"
                rows={table.rows}
                rowKey={(season) => season.seasonId}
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
          title={editingId !== null ? 'Edit season' : 'New season'}
          busy={saving}
          footer={(requestClose) => (
            <>
              <Button variant="ghost" onClick={requestClose} disabled={saving}>
                Cancel
              </Button>
              <Button
                onClick={save}
                status={saving ? 'loading' : saveStatus}
                statusLabels={{
                  loading: 'Saving…',
                  success: 'Saved',
                  error: "Couldn't save",
                }}
                onStatusSettled={(settled) => {
                  setSaveStatus('idle');
                  if (settled === 'success') close();
                }}
              >
                {editingId !== null ? 'Save changes' : 'Create season'}
              </Button>
            </>
          )}
        >
          {formError ? <InlineAlert tone="error">{formError}</InlineAlert> : null}
          <div className="gamification-admin__form">
            <div className="gamification-admin__grid">
              <Input
                id="season-name"
                label="Season name"
                value={draft.seasonName}
                onChange={(e) => setDraft({ ...draft, seasonName: e.target.value })}
              />
              <Input
                id="season-number"
                label="Season number"
                type="number"
                min={1}
                value={draft.seasonNumber}
                onChange={(e) => setDraft({ ...draft, seasonNumber: e.target.value })}
              />
            </div>
            <Textarea
              id="season-description"
              label="Description"
              rows={2}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
            <div className="gamification-admin__grid">
              <Input
                id="season-start"
                label="Start date"
                type="date"
                value={draft.startDate}
                onChange={(e) => setDraft({ ...draft, startDate: e.target.value })}
              />
              <Input
                id="season-end"
                label="End date"
                type="date"
                value={draft.endDate}
                onChange={(e) => setDraft({ ...draft, endDate: e.target.value })}
              />
            </div>

            {editingId !== null ? (
              <fieldset className="gamification-admin__section">
                <legend>Season content (labs)</legend>
                {draft.content.map((row, index) => (
                  <div key={index} className="gamification-admin__content-row">
                    <Input
                      id={`season-content-${index}-lab`}
                      label="Lab ID"
                      type="number"
                      min={1}
                      value={row.contentId}
                      onChange={(e) => updateContentRow(index, { contentId: e.target.value })}
                    />
                    <Input
                      id={`season-content-${index}-order`}
                      label="Release order"
                      type="number"
                      min={0}
                      value={row.releaseOrder}
                      onChange={(e) => updateContentRow(index, { releaseOrder: e.target.value })}
                    />
                    <Checkbox
                      label="Released"
                      checked={row.isReleased}
                      onChange={(e) => updateContentRow(index, { isReleased: e.target.checked })}
                    />
                    <Button variant="ghost" size="sm" onClick={() => removeContentRow(index)}>
                      Remove
                    </Button>
                  </div>
                ))}
                <div className="gamification-admin__actions">
                  <Button variant="secondary" size="sm" onClick={addContentRow}>
                    Add lab
                  </Button>
                </div>
              </fieldset>
            ) : null}

            <Checkbox
              label="Active"
              checked={draft.isActive}
              onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
            />
          </div>
        </Drawer>
      ) : null}
    </div>
  );
}

export default AdminSeasonsPage;
