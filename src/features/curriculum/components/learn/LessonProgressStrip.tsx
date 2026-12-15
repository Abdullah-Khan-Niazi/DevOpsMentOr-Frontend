import { Link } from 'react-router-dom';
import { Icon, Truncate } from '@/shared/components';
import { cn } from '@/shared/utils';
import { getModuleItemRoute } from '../../hooks/useCourseSequence';
import type { ModuleItemDto } from '../../types';

interface LessonProgressStripProps {
  /** Ordered items of the module the lesson belongs to. */
  items: ModuleItemDto[];
  /** Zero-based index of the current item inside `items`. */
  currentIndex: number;
  /** Ids of completed items in this module. */
  completedIds: ReadonlySet<number>;
  /** Link target and name of the module, shown as a plain text link. */
  module: { title: string; to: string } | null;
  /** Tag names of the lesson, shown as plain `#tag` text. */
  tags: string[];
}

/**
 * Where the learner is in the module: module link, "Item N of M" and one segment per item
 * (success = done, ink = current, line = pending). Each segment links to its item.
 */
export function LessonProgressStrip({
  items,
  currentIndex,
  completedIds,
  module,
  tags,
}: LessonProgressStripProps) {
  if (items.length === 0 || currentIndex < 0) return null;

  return (
    <div className="enter-rise flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        {module ? (
          <Link
            to={module.to}
            className="state-layer hit-area press-squish -mx-2 inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-sm px-2 py-1 font-medium text-card-foreground"
          >
            <Icon name="module" size={16} className="shrink-0 text-muted-foreground" />
            <Truncate>{module.title}</Truncate>
          </Link>
        ) : (
          <span />
        )}
        <span className="font-mono text-xs tabular-nums text-muted-foreground" aria-live="polite">
          Item {currentIndex + 1} of {items.length}
        </span>
      </div>

      <ol aria-label="Module progress" className="flex items-center gap-1">
        {items.map((item, index) => {
          const done = completedIds.has(item.itemId);
          const current = index === currentIndex;
          const to = getModuleItemRoute(item);
          const segment = cn(
            'block h-1.5 w-full rounded-full [transition:background-color_var(--motion-color),scale_var(--motion-press)]',
            current ? 'bg-ink' : done ? 'bg-success' : 'bg-paper-line',
          );
          return (
            <li key={item.itemId} className="min-w-0 flex-1">
              {to && !current ? (
                <Link
                  to={to}
                  aria-label={`${item.title}${done ? ', completed' : ''}`}
                  className="state-layer hit-area group -my-2 flex items-center rounded-sm py-2 focus-visible:outline-none focus-visible:[box-shadow:var(--focus-ring)]"
                >
                  <span
                    className={cn(segment, 'group-hover:scale-y-150 group-active:scale-y-100')}
                  />
                </Link>
              ) : (
                <span
                  aria-current={current ? 'step' : undefined}
                  aria-label={current ? `${item.title}, current item` : item.title}
                  className="-my-2 flex items-center py-2"
                >
                  <span className={segment} />
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {tags.length > 0 ? (
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
          {tags.map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
        </p>
      ) : null}
    </div>
  );
}
