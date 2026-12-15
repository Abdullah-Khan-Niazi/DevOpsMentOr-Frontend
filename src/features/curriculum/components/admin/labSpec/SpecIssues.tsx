import { Icon } from '@/shared/components';
import type { LabSpecIssue } from '@/features/labs/types/labSpec';

// Server issues (blocking, mapped from paths to readable locations) and warnings
// (non-blocking lint from the server). Renders nothing when there is neither.

export interface SpecIssuesProps {
  issues: ReadonlyArray<LabSpecIssue>;
  warnings: ReadonlyArray<string>;
  /** Task and step titles by position, to name them in messages. */
  tasks: ReadonlyArray<{ title: string; stepTitles: ReadonlyArray<string> }>;
  /** Shown above the list; defaults to "Fix before saving". */
  heading?: string;
  /** Shows only the first rows and "And N more." (all rows when omitted). */
  maxRows?: number;
}

const FIELD_LABELS: Record<string, string> = {
  mode: 'Mode',
  scenario: 'Scenario',
  intro: 'Introduction',
  setup: 'Setup',
  completionBonus: 'Completion bonus',
  surface: 'Environment view',
  primary: 'First view',
  servicePort: 'Web service port',
  steps: 'Steps',
  tasks: 'Tasks',
  verifyBrokenFirst: 'Verify broken first',
  id: 'Id',
  title: 'Title',
  instructions: 'Instructions',
  kind: 'Kind',
  check: 'Check',
  answer: 'Answer',
  accepted: 'Accepted answers',
  normalize: 'Matching',
  hints: 'Hints',
  text: 'Text',
  points: 'Points',
  hintCost: 'Hint cost',
  wrongPenalty: 'Wrong answer cost',
  guessPenalty: 'Guess cost',
  command: 'Command',
  path: 'Path',
  port: 'Port',
  expect: 'Expect',
  value: 'Value',
  timeoutMs: 'Timeout',
};

const LIST_ITEM_PARENTS = new Set(['setup', 'accepted', 'hints']);

/** `tasks.0.steps.2.check.command` -> `Task 1 "Title", Step 3 "Title", Check, Command`. */
function describeIssuePath(path: string, tasks: SpecIssuesProps['tasks']): string {
  if (path === '') return 'Spec';
  const segments = path.split('.');
  const parts: string[] = [];
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    const previous = segments[index - 1];
    if (/^\d+$/.test(segment)) {
      const position = Number(segment) + 1;
      if (previous === 'tasks') {
        const title = tasks[Number(segment)]?.title;
        parts.push(title ? `Task ${position} "${title}"` : `Task ${position}`);
      } else if (previous === 'steps') {
        const taskIndex = Number(segments[index - 2]);
        const title = tasks[taskIndex]?.stepTitles[Number(segment)];
        parts.push(title ? `Step ${position} "${title}"` : `Step ${position}`);
      } else if (previous === 'hints') {
        parts.push(`Hint ${position}`);
      } else if (previous !== undefined && LIST_ITEM_PARENTS.has(previous)) {
        parts.push(`Item ${position}`);
      } else {
        parts.push(String(position));
      }
    } else {
      parts.push(FIELD_LABELS[segment] ?? segment);
    }
  }
  return parts.join(', ');
}

export function SpecIssues({
  issues,
  warnings,
  tasks,
  heading = 'Fix before saving',
  maxRows,
}: SpecIssuesProps) {
  if (issues.length === 0 && warnings.length === 0) return null;
  const shown = maxRows === undefined ? issues : issues.slice(0, maxRows);

  return (
    <div className="flex flex-col gap-4">
      {issues.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-base font-semibold text-card-foreground">{heading}</h3>
          <ul className="flex flex-col gap-2">
            {shown.map((issue, index) => (
              <li key={`${issue.path}-${index}`} className="flex items-start gap-2 text-sm">
                <Icon name="error" size={18} className="mt-0.5 shrink-0 text-signal" />
                <span className="min-w-0 break-words text-card-foreground">
                  <span className="font-medium">{describeIssuePath(issue.path, tasks)}</span>
                  {': '}
                  {issue.message}
                </span>
              </li>
            ))}
            {shown.length < issues.length ? (
              <li className="text-sm text-muted">And {issues.length - shown.length} more.</li>
            ) : null}
          </ul>
        </section>
      ) : null}

      {warnings.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-base font-semibold text-card-foreground">Warnings</h3>
          <ul className="flex flex-col gap-2">
            {warnings.map((warning, index) => (
              <li key={`${warning}-${index}`} className="flex items-start gap-2 text-sm">
                <Icon name="warning" size={18} className="mt-0.5 shrink-0 text-warning" />
                <span className="min-w-0 break-words text-card-foreground">{warning}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
