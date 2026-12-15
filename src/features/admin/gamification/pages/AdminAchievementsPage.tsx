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
import type { AchievementDto } from '@/features/achievements/types';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminAchievementsSkeleton } from './AdminAchievementsSkeleton';
import { useAdminAchievements } from '../hooks/useAdminGamification';
import type { CreateAchievementPayload } from '../types';

const TRIGGER_TYPES: Array<{
  value: CreateAchievementPayload['triggerType'];
  label: string;
}> = [
  { value: 'lesson_completions', label: 'Lesson completions' },
  { value: 'quiz_pass_count', label: 'Quizzes passed' },
  { value: 'lab_completions', label: 'Lab completions' },
  { value: 'course_completions', label: 'Course completions' },
  { value: 'streak_days', label: 'Streak days' },
  { value: 'points_balance', label: 'Points balance' },
];

interface AchievementDraft {
  name: string;
  description: string;
  pointsAwarded: string;
  triggerType: CreateAchievementPayload['triggerType'];
  triggerValue: string;
  isActive: boolean;
}

const emptyDraft: AchievementDraft = {
  name: '',
  description: '',
  pointsAwarded: '0',
  triggerType: 'lab_completions',
  triggerValue: '{}',
  isActive: true,
};

/** SCR-F7-08: platform-admin achievement catalog management. */
export function AdminAchievementsPage() {
  const { query, create, update, toggleActive: activeMutation } = useAdminAchievements();
  const [draft, setDraft] = useState<AchievementDraft | null>(null);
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

  const openEdit = (achievementId: number): void => {
    const achievement = (query.data ?? []).find((item) => item.achievementId === achievementId);
    if (!achievement) return;
    setEditingId(achievementId);
    setDraft({
      name: achievement.name,
      description: achievement.description ?? '',
      pointsAwarded: String(achievement.pointsAwarded),
      triggerType:
        (achievement.triggerType as CreateAchievementPayload['triggerType']) ?? 'lab_completions',
      triggerValue: JSON.stringify(achievement.triggerValue ?? {}),
      isActive: achievement.isActive,
    });
  };

  const close = (): void => {
    setDraft(null);
    setEditingId(null);
  };

  const save = (): void => {
    if (!draft) return;
    if (draft.name.trim().length < 3) {
      setFormError('Achievement name needs at least 3 characters');
      return;
    }
    setFormError(null);
    let triggerValue: Record<string, unknown>;
    try {
      triggerValue = JSON.parse(draft.triggerValue) as Record<string, unknown>;
      if (
        triggerValue === null ||
        typeof triggerValue !== 'object' ||
        Array.isArray(triggerValue)
      ) {
        throw new Error('Trigger value must be a valid JSON object.');
      }
    } catch (err: unknown) {
      setFormError(getErrorMessage(err, 'Trigger value must be a JSON object, like {"count": 5}'));
      return;
    }
    const payload: CreateAchievementPayload = {
      name: draft.name.trim(),
      pointsAwarded: Number(draft.pointsAwarded) || 0,
      triggerType: draft.triggerType,
      triggerValue,
      isActive: draft.isActive,
    };
    if (draft.description.trim()) payload.description = draft.description.trim();
    setSaving(true);
    setSaveStatus('idle');
    const request =
      editingId !== null
        ? update.mutateAsync({ achievementId: editingId, payload })
        : create.mutateAsync(payload);
    request
      .then(() => setSaveStatus('success'))
      .catch((err: unknown) => {
        setSaveStatus('error');
        setFormError(getErrorMessage(err, 'The achievement was not saved. Try again.'));
      })
      .finally(() => setSaving(false));
  };

  const toggleActive = (achievementId: number): void => {
    const achievement = (query.data ?? []).find((item) => item.achievementId === achievementId);
    if (!achievement) return;
    setRowError(null);
    activeMutation.mutate(
      { achievementId, isActive: !achievement.isActive },
      {
        onError: (err: unknown) => {
          setRowError(getErrorMessage(err, `${achievement.name} was not updated. Try again.`));
        },
      },
    );
  };

  const needle = search.trim().toLowerCase();
  const filtersActive = needle !== '' || activeFilter !== '';
  const allAchievements = query.data ?? [];
  const visibleAchievements = allAchievements.filter(
    (achievement) =>
      (needle === '' ||
        achievement.name.toLowerCase().includes(needle) ||
        (achievement.description ?? '').toLowerCase().includes(needle)) &&
      (activeFilter === '' || achievement.isActive === (activeFilter === 'active')),
  );

  const columns: DataTableColumn<AchievementDto>[] = [
    {
      id: 'name',
      header: 'Achievement',
      sortValue: (a) => a.name.toLowerCase(),
      render: (a) => (
        <>
          <div className="font-medium text-card-foreground">{a.name}</div>
          {a.description ? <div className="text-xs text-muted">{a.description}</div> : null}
        </>
      ),
    },
    {
      id: 'trigger',
      header: 'Trigger',
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      className: 'font-mono text-xs',
      sortValue: (a) => a.triggerType ?? '',
      render: (a) => a.triggerType ?? '-',
    },
    {
      id: 'points',
      header: 'Points',
      hideBelow: 'sm',
      className: 'tabular-nums',
      sortValue: (a) => a.pointsAwarded,
      render: (a) => a.pointsAwarded,
    },
    {
      id: 'active',
      header: 'Active',
      sortValue: (a) => (a.isActive ? 1 : 0),
      render: (a) => (
        <Switch
          hideLabel
          label={`Active: ${a.name}`}
          checked={a.isActive}
          status={
            activeMutation.variables?.achievementId === a.achievementId
              ? mutationStatus(activeMutation)
              : 'idle'
          }
          onCheckedChange={() => toggleActive(a.achievementId)}
        />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (a) => (
        <IconButton
          icon="edit"
          label={`Edit ${a.name}`}
          onClick={() => openEdit(a.achievementId)}
        />
      ),
    },
  ];

  const table = useClientTable(visibleAchievements, columns, {
    resetKey: `${needle}|${activeFilter}`,
  });

  if (query.isLoading) {
    return <AdminAchievementsSkeleton />;
  }

  const resetFilters = (): void => {
    setSearch('');
    setActiveFilter('');
  };

  return (
    <div className="grid gap-4">
      <Fab actions={[{ id: 'new', label: 'New achievement', icon: 'plus', onClick: openCreate }]} />

      {query.isError ? (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : allAchievements.length === 0 ? (
        <EmptyState icon="award" title="No achievements configured" />
      ) : (
        <>
          <DataToolbar>
            <SearchInput
              label="Search achievements"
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
          {visibleAchievements.length === 0 ? (
            <EmptyState icon="search" title="No achievements match" />
          ) : (
            <>
              <DataTable
                label="Achievements"
                rows={table.rows}
                rowKey={(a) => a.achievementId}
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
          title={editingId !== null ? 'Edit achievement' : 'New achievement'}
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
                {editingId !== null ? 'Save changes' : 'Create achievement'}
              </Button>
            </>
          )}
        >
          {formError ? <InlineAlert tone="error">{formError}</InlineAlert> : null}
          <div className="gamification-admin__form">
            <Input
              id="achievement-name"
              label="Name"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <Textarea
              id="achievement-description"
              label="Description"
              rows={2}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
            <div className="gamification-admin__grid">
              <Select
                id="achievement-trigger-type"
                label="Trigger type"
                value={draft.triggerType}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    triggerType: e.target.value as CreateAchievementPayload['triggerType'],
                  })
                }
                options={TRIGGER_TYPES.map((trigger) => ({
                  value: trigger.value,
                  label: trigger.label,
                }))}
              />
              <Input
                id="achievement-points"
                label="Points awarded"
                type="number"
                min={0}
                value={draft.pointsAwarded}
                onChange={(e) => setDraft({ ...draft, pointsAwarded: e.target.value })}
              />
            </div>
            <Textarea
              id="achievement-trigger-value"
              label="Trigger value (JSON object)"
              rows={3}
              placeholder='{"count": 5}'
              value={draft.triggerValue}
              onChange={(e) => setDraft({ ...draft, triggerValue: e.target.value })}
            />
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

export default AdminAchievementsPage;
