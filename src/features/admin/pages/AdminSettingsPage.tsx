import { useState, useMemo } from 'react';
import {
  Button,
  type ButtonStatus,
  Card,
  EmptyState,
  ErrorState,
  InlineAlert,
  Input,
  Modal,
  PageHeader,
  SearchInput,
  Select,
  LoadingState,
} from '@/shared/components';
import { useAdminSystemSettings } from '../hooks';
import type { SystemSetting } from '../types';

function displayValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return value === null ? 'null' : JSON.stringify(value);
}

export function AdminSettingsPage() {
  const { query, update } = useAdminSystemSettings();
  const [editing, setEditing] = useState<SystemSetting | null>(null);
  const [editValue, setEditValue] = useState('');
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('all');
  const [saveStatus, setSaveStatus] = useState<ButtonStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const openEditor = (setting: SystemSetting) => {
    setEditing(setting);
    setEditValue(displayValue(setting.settingValue));
    setSaveError(null);
  };

  const saveEdit = () => {
    if (!editing) return;
    setSaveError(null);
    setSaveStatus('loading');
    update.mutate(
      { key: editing.settingKey, value: normalize(editValue) },
      {
        onSuccess: () => setSaveStatus('success'),
        onError: (error) => {
          setSaveStatus('error');
          setSaveError(
            `${editing.settingKey} was not saved: ${error.message}. Check the value and try again.`,
          );
        },
      },
    );
  };

  // Success shows "Saved" on the button, then the editor closes itself.
  const settleSave = () => {
    if (saveStatus === 'success') setEditing(null);
    setSaveStatus('idle');
  };

  const normalize = (raw: string): unknown => {
    if (editing?.settingValue !== null && typeof editing?.settingValue !== 'string') {
      const num = Number(raw);
      if (!Number.isNaN(num) && raw.trim() !== '') return num;
      if (raw === 'true') return true;
      if (raw === 'false') return false;
    }
    return raw;
  };

  const availableGroups = useMemo(() => {
    if (!query.data) return [];
    const set = new Set<string>();
    query.data.forEach((s) => {
      if (s.groupName) set.add(s.groupName);
    });
    return Array.from(set);
  }, [query.data]);

  const filteredSettings = useMemo(() => {
    if (!query.data) return [];
    return query.data.filter((setting) => {
      if (selectedGroup !== 'all' && setting.groupName !== selectedGroup) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const keyMatch = setting.settingKey.toLowerCase().includes(q);
        const descMatch = setting.description?.toLowerCase().includes(q);
        if (!keyMatch && !descMatch) return false;
      }
      return true;
    });
  }, [query.data, selectedGroup, search]);

  return (
    <div className="space-y-6 w-full min-w-0 max-w-full">
      <PageHeader title="System settings" />

      {query.isError ? (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : null}

      {query.isLoading ? (
        <Card aria-busy="true">
          <LoadingState label="Loading platform settings" />
        </Card>
      ) : query.data ? (
        <Card>
          <div className="mb-4 flex w-full flex-wrap items-end gap-3">
            <SearchInput
              id="settings-search"
              className="min-w-0 flex-1 basis-64"
              label="Search setting key or description"
              value={search}
              onValueChange={setSearch}
            />

            <Select
              id="settings-group"
              label="Group"
              inline
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              options={[
                { value: 'all', label: 'All groups' },
                ...availableGroups.map((g) => ({ value: g, label: g })),
              ]}
            />

            {(search || selectedGroup !== 'all') && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setSelectedGroup('all');
                }}
              >
                Reset
              </Button>
            )}
          </div>

          <div className="w-full max-w-full overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead>
                <tr className="text-xs text-muted">
                  <th className="px-3 py-2 font-medium">Setting key</th>
                  <th className="px-3 py-2 font-medium">Value</th>
                  <th className="px-3 py-2 font-medium w-28">Group</th>
                  <th className="px-3 py-2 font-medium w-28">Updated</th>
                  <th className="px-3 py-2 font-medium w-20 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredSettings.map((setting) => (
                  <tr
                    key={setting.settingId}
                    className="[transition:background-color_var(--motion-color)] hover:bg-surface-hover"
                  >
                    <td className="px-3 py-2 font-semibold text-card-foreground">
                      {setting.settingKey}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs text-card-foreground">
                      <span>{displayValue(setting.settingValue)}</span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-muted">
                      {setting.groupName ?? '-'}
                    </td>
                    <td className="px-3 py-2 text-muted whitespace-nowrap">
                      {setting.updatedAt ? new Date(setting.updatedAt).toLocaleDateString() : '-'}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {setting.isEditable ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditor(setting)}
                        >
                          Edit
                        </Button>
                      ) : (
                        <span className="text-xs text-muted">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredSettings.length === 0 ? (
              <EmptyState icon="settings" title="No settings match these filters" />
            ) : null}
          </div>
        </Card>
      ) : null}

      <Modal
        open={editing !== null}
        onClose={update.isPending ? () => undefined : () => setEditing(null)}
        title={`Edit ${editing?.settingKey ?? ''}`}
      >
        <div className="space-y-4 font-mono text-xs">
          {editing ? (
            <Input
              id="setting-value"
              label="Configuration value"
              className="font-mono text-xs"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
            />
          ) : null}

          {saveError ? <InlineAlert tone="error">{saveError}</InlineAlert> : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditing(null)}
              disabled={update.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={saveEdit}
              status={saveStatus}
              statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
              onStatusSettled={settleSave}
              disabled={!editing || editValue.trim() === ''}
            >
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default AdminSettingsPage;
