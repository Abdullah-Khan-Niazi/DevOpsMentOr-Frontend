import { useMemo, useState } from 'react';
import {
  Button,
  type ButtonStatus,
  Callout,
  EmptyState,
  ErrorState,
  Input,
  NotionPage,
  NotionPageSkeleton,
  NotionTitle,
  PropertyList,
  SearchInput,
  StatBlocks,
  Switch,
  Textarea,
  ToggleBlock,
  toast,
} from '@/shared/components';
import { useAdminSystemSettings } from '../hooks';
import type { SystemSetting } from '../types';

/* ─── Value model ────────────────────────────────────────────────────────
 * Settings are stored as JSON. Most seeded rows wrap the value as `{ value: X }`; the editor
 * edits the inner value and saves it back in the same shape so readers keep working. */

type ValueKind = 'boolean' | 'number' | 'string' | 'list' | 'json';
type Draft = string | boolean;

interface SettingShape {
  inner: unknown;
  wrapped: boolean;
  kind: ValueKind;
}

function shapeOf(raw: unknown): SettingShape {
  const wrapped =
    raw !== null &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    Object.keys(raw).length === 1 &&
    'value' in raw;
  const inner = wrapped ? (raw as { value: unknown }).value : raw;
  let kind: ValueKind = 'json';
  if (typeof inner === 'boolean') kind = 'boolean';
  else if (typeof inner === 'number') kind = 'number';
  else if (typeof inner === 'string') kind = 'string';
  else if (Array.isArray(inner) && inner.every((item) => typeof item === 'string')) kind = 'list';
  return { inner, wrapped, kind };
}

function toDraft({ inner, kind }: SettingShape): Draft {
  switch (kind) {
    case 'boolean':
      return inner as boolean;
    case 'number':
      return String(inner);
    case 'string':
      return inner as string;
    case 'list':
      return (inner as string[]).join(', ');
    default:
      return JSON.stringify(inner, null, 2);
  }
}

/** Parses a draft back into a stored value, or returns an error sentence. */
function fromDraft(draft: Draft, shape: SettingShape): { value: unknown } | { error: string } {
  let inner: unknown;
  switch (shape.kind) {
    case 'boolean':
      inner = draft === true;
      break;
    case 'number': {
      const text = String(draft).trim();
      const num = Number(text);
      if (text === '' || Number.isNaN(num)) return { error: 'Enter a number, like 30' };
      inner = num;
      break;
    }
    case 'string':
      inner = String(draft);
      break;
    case 'list':
      inner = String(draft)
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      break;
    default:
      try {
        inner = JSON.parse(String(draft));
      } catch {
        return { error: 'This is not valid JSON. Check brackets, quotes and commas.' };
      }
  }
  return { value: shape.wrapped ? { value: inner } : inner };
}

function readableValue(shape: SettingShape): string {
  switch (shape.kind) {
    case 'boolean':
      return shape.inner ? 'On' : 'Off';
    case 'list':
      return (shape.inner as string[]).join(', ') || 'Empty list';
    case 'json':
      return JSON.stringify(shape.inner);
    default:
      return String(shape.inner);
  }
}

/** `platform.notifications.opt_out_all` → `Opt out all`. */
function humanizeKey(key: string): string {
  const last = key.split('.').pop() ?? key;
  const words = last.replace(/[_-]+/g, ' ').trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function groupLabel(group: string): string {
  return group.charAt(0).toUpperCase() + group.slice(1).replace(/[_-]+/g, ' ');
}

function formatDate(value: string | null): string | null {
  return value
    ? new Date(value).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : null;
}

const GENERAL = 'General';

/* ─── Group block ──────────────────────────────────────────────────────── */

interface SettingsGroupProps {
  group: string;
  settings: SystemSetting[];
  save: (key: string, value: unknown) => Promise<unknown>;
}

function SettingsGroup({ group, settings, save }: SettingsGroupProps) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<ButtonStatus>('idle');

  const shapes = useMemo(
    () => new Map(settings.map((s) => [s.settingKey, shapeOf(s.settingValue)])),
    [settings],
  );

  const dirtyKeys = Object.keys(drafts).filter((key) => {
    const shape = shapes.get(key);
    return shape !== undefined && drafts[key] !== toDraft(shape);
  });
  const editableCount = settings.filter((s) => s.isEditable).length;

  const setDraft = (key: string, value: Draft) => {
    setDrafts((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const handleSave = async () => {
    const parsed: Array<{ key: string; value: unknown }> = [];
    const nextErrors: Record<string, string> = {};
    for (const key of dirtyKeys) {
      const shape = shapes.get(key);
      if (!shape) continue;
      const result = fromDraft(drafts[key], shape);
      if ('error' in result) nextErrors[key] = result.error;
      else parsed.push({ key, value: result.value });
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setStatus('loading');
    const results = await Promise.allSettled(parsed.map(({ key, value }) => save(key, value)));
    const failed = parsed.filter((_, index) => results[index].status === 'rejected');
    if (failed.length === 0) {
      setStatus('success');
      setDrafts({});
      return;
    }
    setStatus('error');
    const savedKeys = new Set(
      parsed.filter((_, index) => results[index].status === 'fulfilled').map((p) => p.key),
    );
    setDrafts((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => !savedKeys.has(key))),
    );
    toast.error(
      `${failed.map((f) => f.key).join(', ')} ${failed.length === 1 ? 'was' : 'were'} not saved. Try again.`,
    );
  };

  return (
    <ToggleBlock title={groupLabel(group)} icon="settings" count={settings.length}>
      <div className="grid gap-3">
        <PropertyList
          items={settings.map((setting) => {
            const shape = shapes.get(setting.settingKey) ?? shapeOf(setting.settingValue);
            const key = setting.settingKey;
            const draft = drafts[key] ?? toDraft(shape);
            const error = errors[key];
            const label = humanizeKey(key);
            const updated = formatDate(setting.updatedAt);

            let editor;
            if (!setting.isEditable) {
              editor = (
                <span className="font-mono text-sm [overflow-wrap:anywhere]">
                  {readableValue(shape)}
                </span>
              );
            } else if (shape.kind === 'boolean') {
              editor = (
                <Switch
                  size="sm"
                  aria-label={label}
                  checked={draft === true}
                  onCheckedChange={(next) => setDraft(key, next)}
                  disabled={status === 'loading'}
                />
              );
            } else if (shape.kind === 'json') {
              editor = (
                <Textarea
                  aria-label={label}
                  rows={4}
                  className="font-mono text-xs"
                  value={String(draft)}
                  error={error}
                  onChange={(event) => setDraft(key, event.target.value)}
                  disabled={status === 'loading'}
                />
              );
            } else {
              editor = (
                <Input
                  size="sm"
                  aria-label={label}
                  type={shape.kind === 'number' ? 'number' : 'text'}
                  inputMode={shape.kind === 'number' ? 'decimal' : undefined}
                  value={String(draft)}
                  error={error}
                  onChange={(event) => setDraft(key, event.target.value)}
                  disabled={status === 'loading'}
                />
              );
            }

            return {
              label,
              value: (
                <div className="grid min-w-0 gap-1">
                  <div className="min-w-0 max-w-md">{editor}</div>
                  {setting.description ? (
                    <span className="text-xs text-muted">{setting.description}</span>
                  ) : null}
                  <span className="font-mono text-xs text-muted [overflow-wrap:anywhere]">
                    {key}
                    {shape.kind === 'list' && setting.isEditable ? ' · comma separated' : ''}
                    {!setting.isEditable ? ' · read-only' : ''}
                    {updated ? ` · updated ${updated}` : ''}
                  </span>
                </div>
              ),
            };
          })}
        />

        {editableCount > 0 ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {dirtyKeys.length > 0 ? (
              <span className="mr-auto text-xs text-muted" role="status">
                {dirtyKeys.length} unsaved {dirtyKeys.length === 1 ? 'change' : 'changes'}
              </span>
            ) : null}
            {dirtyKeys.length > 0 && status !== 'loading' ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDrafts({});
                  setErrors({});
                }}
              >
                Discard
              </Button>
            ) : null}
            <Button
              variant="primary"
              size="sm"
              iconName="save"
              onClick={() => void handleSave()}
              disabled={dirtyKeys.length === 0 && status === 'idle'}
              status={status}
              statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
              onStatusSettled={() => setStatus('idle')}
            >
              Save {groupLabel(group).toLowerCase()}
            </Button>
          </div>
        ) : null}
      </div>
    </ToggleBlock>
  );
}

/* ─── Page ─────────────────────────────────────────────────────────────── */

export function AdminSettingsPage() {
  const { query, update } = useAdminSystemSettings();
  const [search, setSearch] = useState('');

  const settings = useMemo(() => query.data ?? [], [query.data]);

  const groups = useMemo(() => {
    const term = search.trim().toLowerCase();
    const map = new Map<string, SystemSetting[]>();
    for (const setting of settings) {
      if (
        term &&
        !setting.settingKey.toLowerCase().includes(term) &&
        !(setting.description ?? '').toLowerCase().includes(term)
      ) {
        continue;
      }
      const group = setting.groupName ?? GENERAL;
      const list = map.get(group) ?? [];
      list.push(setting);
      map.set(group, list);
    }
    return [...map.entries()]
      .sort(([a], [b]) => (a === GENERAL ? 1 : b === GENERAL ? -1 : a.localeCompare(b)))
      .map(([group, list]) => ({
        group,
        list: list.sort((a, b) => a.settingKey.localeCompare(b.settingKey)),
      }));
  }, [settings, search]);

  if (query.isLoading) {
    return <NotionPageSkeleton label="Loading platform settings" stats={4} sections={3} />;
  }

  const editable = settings.filter((s) => s.isEditable).length;
  const lastChanged = settings
    .map((s) => s.updatedAt)
    .filter((v): v is string => v !== null)
    .sort()
    .pop();
  const maintenance = settings.find((s) => s.settingKey === 'platform.maintenance.mode');
  const maintenanceOn = maintenance ? shapeOf(maintenance.settingValue).inner === true : false;

  return (
    <NotionPage>
      <NotionTitle icon="settings" title="Platform settings" />

      {query.isError ? (
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      ) : (
        <>
          <StatBlocks
            items={[
              { label: 'Settings', value: settings.length },
              {
                label: 'Editable',
                value: editable,
                hint: `${settings.length - editable} read-only`,
              },
              { label: 'Groups', value: new Set(settings.map((s) => s.groupName ?? GENERAL)).size },
              { label: 'Last change', value: formatDate(lastChanged ?? null) ?? 'Never' },
            ]}
          />

          {maintenanceOn ? (
            <Callout icon="warning" tone="warning" title="Maintenance mode is on">
              The platform.maintenance.mode setting is switched on. Turn it off in the Platform
              group when maintenance is over.
            </Callout>
          ) : null}

          <SearchInput
            id="settings-search"
            size="sm"
            label="Search settings by key or description"
            value={search}
            onValueChange={setSearch}
          />

          {groups.length === 0 ? (
            <EmptyState
              icon="settings"
              title={search ? 'No settings match this search' : 'No platform settings yet'}
            />
          ) : (
            <div className="grid gap-4">
              {groups.map(({ group, list }) => (
                <SettingsGroup
                  key={group}
                  group={group}
                  settings={list}
                  save={(key, value) => update.mutateAsync({ key, value })}
                />
              ))}
            </div>
          )}
        </>
      )}
    </NotionPage>
  );
}

export default AdminSettingsPage;
