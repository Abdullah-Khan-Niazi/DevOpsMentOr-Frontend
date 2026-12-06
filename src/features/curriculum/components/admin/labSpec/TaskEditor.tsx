import { useId } from 'react';
import { Button, Input } from '@/shared/components';
import { MarkdownField } from '../fields/MarkdownField';
import {
  MAX_INSTRUCTIONS_LENGTH,
  MAX_TITLE_LENGTH,
  STEP_ID_MAX_LENGTH,
  type TaskDraft,
} from './labSpecSchema';

// One task of the spec: a title, optional instructions shown for the whole task, and its id
// (`t1`, following the position until edited). `issues` are messages relative to the task.

export interface TaskEditorProps {
  entry: TaskDraft;
  issues: Record<string, string>;
  disabled?: boolean;
  onChange: (next: TaskDraft) => void;
}

export function TaskEditor({ entry, issues, disabled = false, onChange }: TaskEditorProps) {
  const idPrefix = `task-${useId()}`;

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <h3 className="text-base font-semibold text-card-foreground">Task</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          id={`${idPrefix}-title`}
          label="Title"
          required
          maxLength={MAX_TITLE_LENGTH}
          value={entry.title}
          disabled={disabled}
          error={issues.title}
          onChange={(event) => onChange({ ...entry, title: event.target.value })}
        />
        <Input
          id={`${idPrefix}-id`}
          label="Task id"
          required
          className="font-mono"
          spellCheck={false}
          autoComplete="off"
          maxLength={STEP_ID_MAX_LENGTH}
          value={entry.id}
          disabled={disabled}
          error={issues.id}
          hint={entry.autoId ? 'Follows the position until edited.' : undefined}
          onChange={(event) => onChange({ ...entry, autoId: false, id: event.target.value })}
        />
      </div>
      {entry.autoId ? null : (
        <div>
          <Button
            variant="ghost"
            size="sm"
            iconName="refresh"
            disabled={disabled}
            onClick={() => onChange({ ...entry, autoId: true })}
          >
            Use the automatic id
          </Button>
        </div>
      )}
      <MarkdownField
        id={`${idPrefix}-instructions`}
        label="Task instructions"
        value={entry.instructions}
        maxLength={MAX_INSTRUCTIONS_LENGTH}
        rows={6}
        disabled={disabled}
        error={issues.instructions}
        onChange={(instructions) => onChange({ ...entry, instructions })}
      />
    </section>
  );
}
