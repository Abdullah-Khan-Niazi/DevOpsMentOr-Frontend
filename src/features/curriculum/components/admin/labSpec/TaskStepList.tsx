import { Button, Icon, IconButton } from '@/shared/components';
import { ReorderList } from '../ReorderList';
import { MAX_STEPS, MAX_STEPS_PER_TASK, MAX_TASKS, type TaskDraft } from './labSpecSchema';

// Tasks of the spec with their steps nested, in order. Tasks and steps are selected,
// reordered (drag or Alt+arrows), duplicated (steps) and deleted. Purely presentational:
// the drawer owns the draft.

export type Selection = { kind: 'task'; key: string } | { kind: 'step'; key: string };

export interface TaskStepListProps {
  tasks: TaskDraft[];
  selection: Selection | null;
  /** Keys of tasks and steps with validation issues. */
  flaggedKeys: ReadonlySet<string>;
  disabled?: boolean;
  onSelect: (selection: Selection) => void;
  onReorderTasks: (keys: Array<number | string>) => void;
  onReorderSteps: (taskKey: string, keys: Array<number | string>) => void;
  onAddTask: () => void;
  onDeleteTask: (taskKey: string) => void;
  onAddStep: (taskKey: string) => void;
  onDuplicateStep: (taskKey: string, stepKey: string) => void;
  onDeleteStep: (taskKey: string, stepKey: string) => void;
}

export function TaskStepList({
  tasks,
  selection,
  flaggedKeys,
  disabled = false,
  onSelect,
  onReorderTasks,
  onReorderSteps,
  onAddTask,
  onDeleteTask,
  onAddStep,
  onDuplicateStep,
  onDeleteStep,
}: TaskStepListProps) {
  const stepTotal = tasks.reduce((sum, task) => sum + task.steps.length, 0);
  const stepsFull = stepTotal >= MAX_STEPS;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="input-label">
          Tasks ({tasks.length}) and steps ({stepTotal})
        </span>
        <Button
          variant="secondary"
          size="sm"
          iconName="plus"
          disabled={disabled || tasks.length >= MAX_TASKS}
          onClick={onAddTask}
        >
          Add task
        </Button>
      </div>

      <ReorderList
        ariaLabel="Tasks"
        items={tasks}
        getId={(task) => task.key}
        disabled={disabled}
        onReorder={onReorderTasks}
        renderItem={(task) => {
          const taskSelected = selection?.kind === 'task' && selection.key === task.key;
          return (
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-current={taskSelected ? 'true' : undefined}
                  onClick={() => onSelect({ kind: 'task', key: task.key })}
                  className="state-layer flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-2 text-left"
                >
                  <Icon
                    name="layers"
                    size={18}
                    className={taskSelected ? undefined : 'text-muted'}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-card-foreground">
                      {task.title || 'Untitled task'}
                    </span>
                    <span className="block truncate font-mono text-micro text-muted">
                      {task.id} · {task.steps.length} {task.steps.length === 1 ? 'step' : 'steps'}
                    </span>
                  </span>
                  {flaggedKeys.has(task.key) ? (
                    <Icon name="warning" size={16} title="Has issues" className="text-signal" />
                  ) : null}
                </button>
                <IconButton
                  icon="plus"
                  label="Add step to this task"
                  size="sm"
                  disabled={disabled || stepsFull || task.steps.length >= MAX_STEPS_PER_TASK}
                  onClick={() => onAddStep(task.key)}
                />
                <IconButton
                  icon="delete"
                  label="Delete task"
                  size="sm"
                  tone="danger"
                  disabled={disabled || tasks.length <= 1}
                  onClick={() => onDeleteTask(task.key)}
                />
              </div>

              <div className="pl-2">
                <ReorderList
                  ariaLabel={`Steps of ${task.title || 'untitled task'}`}
                  items={task.steps}
                  getId={(entry) => entry.key}
                  disabled={disabled}
                  onReorder={(keys) => onReorderSteps(task.key, keys)}
                  renderItem={(entry) => {
                    const selected = selection?.kind === 'step' && selection.key === entry.key;
                    return (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-current={selected ? 'step' : undefined}
                          onClick={() => onSelect({ kind: 'step', key: entry.key })}
                          className="state-layer flex min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1.5 text-left"
                        >
                          <Icon
                            name={entry.step.kind === 'task' ? 'task' : 'quiz'}
                            size={16}
                            className={selected ? undefined : 'text-muted'}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-card-foreground">
                              {entry.step.title || 'Untitled step'}
                            </span>
                            <span className="block truncate font-mono text-micro text-muted">
                              {entry.step.id}
                              {entry.step.surface === 'gui' ? ' · Web UI' : null}
                              {entry.step.surface === 'both' ? ' · Terminal and Web UI' : null}
                            </span>
                          </span>
                          {flaggedKeys.has(entry.key) ? (
                            <Icon
                              name="warning"
                              size={16}
                              title="Has issues"
                              className="text-signal"
                            />
                          ) : null}
                        </button>
                        <IconButton
                          icon="copy"
                          label="Duplicate step"
                          size="sm"
                          disabled={
                            disabled || stepsFull || task.steps.length >= MAX_STEPS_PER_TASK
                          }
                          onClick={() => onDuplicateStep(task.key, entry.key)}
                        />
                        <IconButton
                          icon="delete"
                          label="Delete step"
                          size="sm"
                          tone="danger"
                          disabled={disabled || task.steps.length <= 1}
                          onClick={() => onDeleteStep(task.key, entry.key)}
                        />
                      </div>
                    );
                  }}
                />
              </div>
            </div>
          );
        }}
      />
    </div>
  );
}
