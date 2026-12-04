import '../styles/gamification-admin.css';
import { useState } from 'react';
import {
  Button,
  type ButtonStatus,
  Card,
  Checkbox,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  InlineAlert,
  PageHeader,
  Select,
  Textarea,
} from '@/shared/components';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminAchievementsSkeleton } from './AdminAchievementsSkeleton';
import { useAdminAchievements } from '../hooks/useAdminGamification';
import type { CreateAchievementPayload } from '../types';

const TRIGGER_TYPES: Array<{
  value: CreateAchievementPayload['triggerType'];
  label: string;
}> = [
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
  const { query, create, update } = useAdminAchievements();
  const [draft, setDraft] = useState<AchievementDraft | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>('idle');
  const [formError, setFormError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);
  const [rowResult, setRowResult] = useState<{
    id: number;
    status: ButtonStatus;
  } | null>(null);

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
      triggerValue: '{}',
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
    setRowResult(null);
    update
      .mutateAsync({ achievementId, payload: { isActive: !achievement.isActive } })
      .then(() => setRowResult({ id: achievementId, status: 'success' }))
      .catch((err: unknown) => {
        setRowResult({ id: achievementId, status: 'error' });
        setRowError(getErrorMessage(err, `${achievement.name} was not updated. Try again.`));
      });
  };

  if (query.isLoading) {
    return <AdminAchievementsSkeleton />;
  }

  return (
    <div>
      <PageHeader
        title="Achievements"
        actions={<Button onClick={openCreate}>New achievement</Button>}
      />

      {query.isError ? (
        <ErrorState
          message={query.error?.message ?? 'Could not load the achievement catalog.'}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : (query.data?.length ?? 0) === 0 ? (
        <EmptyState icon="award" title="No achievements configured" />
      ) : (
        <Card>
          <div className="gamification-admin__scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Achievement</th>
                  <th>Trigger</th>
                  <th>Points</th>
                  <th>Status</th>
                  <th aria-label="actions" />
                </tr>
              </thead>
              <tbody>
                {(query.data ?? []).map((achievement) => (
                  <tr key={achievement.achievementId}>
                    <td>
                      <strong>{achievement.name}</strong>
                      {achievement.description ? (
                        <div className="admin-table__muted">{achievement.description}</div>
                      ) : null}
                    </td>
                    <td>{achievement.triggerType ?? '–'}</td>
                    <td>{achievement.pointsAwarded}</td>
                    <td>{achievement.isActive ? 'Active' : 'Inactive'}</td>
                    <td>
                      <div className="admin-table__actions">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openEdit(achievement.achievementId)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleActive(achievement.achievementId)}
                          status={
                            update.isPending &&
                            update.variables?.achievementId === achievement.achievementId
                              ? 'loading'
                              : rowResult?.id === achievement.achievementId
                                ? rowResult.status
                                : 'idle'
                          }
                          statusLabels={{
                            loading: 'Saving…',
                            success: 'Saved',
                            error: "Couldn't save",
                          }}
                          onStatusSettled={() => setRowResult(null)}
                          disabled={update.isPending}
                        >
                          {achievement.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {rowError ? <InlineAlert tone="error">{rowError}</InlineAlert> : null}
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
