import type { ReactNode, ThHTMLAttributes } from 'react';
import { Icon } from '@/shared/components/Icon';
import './SortableHeader.css';

export type SortDirection = 'asc' | 'desc';

export interface SortableHeaderProps<C extends string> extends Omit<
  ThHTMLAttributes<HTMLTableCellElement>,
  'onClick' | 'children'
> {
  /** Column key this header sorts by. */
  column: C;
  /** Column currently sorted, if any. */
  activeColumn: C | null | undefined;
  direction: SortDirection;
  onSort: (column: C) => void;
  children: ReactNode;
  disabled?: boolean;
}

/**
 * Table header cell with a stateful sort button (rest, hover, pressed, focus-visible,
 * selected = active sort column, selected+hover, disabled). The arrow flips with a
 * spatial spring; inactive columns show a dimmed sort glyph that brightens on hover.
 */
export function SortableHeader<C extends string>({
  column,
  activeColumn,
  direction,
  onSort,
  children,
  disabled = false,
  className,
  ...thProps
}: SortableHeaderProps<C>) {
  const active = activeColumn === column;
  return (
    <th
      {...thProps}
      className={className}
      aria-sort={active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        className="sortable-header state-layer"
        data-active={active || undefined}
        aria-pressed={active}
        aria-disabled={disabled || undefined}
        onClick={() => {
          if (!disabled) onSort(column);
        }}
      >
        <span>{children}</span>
        <span className="sortable-header__icon" data-direction={active ? direction : undefined}>
          <Icon name={active ? 'arrow-up' : 'sort'} size={14} selected={active} />
        </span>
      </button>
    </th>
  );
}
