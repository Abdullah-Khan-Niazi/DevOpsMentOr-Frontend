import { useMemo, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import {
  SortableHeader,
  type SortDirection,
} from '@/shared/components/SortableHeader/SortableHeader';
import { Clamp } from '@/shared/components/Truncate';
import { cn } from '@/shared/utils';
import './DataTable.css';

export type DataTableBreakpoint = 'sm' | 'md' | 'lg' | 'xl';

export interface DataTableColumn<R> {
  id: string;
  header: ReactNode;
  render: (row: R) => ReactNode;
  /** Client-side sort key; presence makes the column sortable when `sort` is not controlled. */
  sortValue?: (row: R) => string | number | null;
  /** Server-side sort: the column is sortable through the controlled `sort` prop. */
  sortable?: boolean;
  align?: 'start' | 'end';
  /** Hidden below this breakpoint so the grid never needs its own scroll area. */
  hideBelow?: DataTableBreakpoint;
  /** Header announced to screen readers only (for example an actions column). */
  srOnlyHeader?: boolean;
  /** Keep the cell on one line. */
  nowrap?: boolean;
  /** Muted secondary text. */
  muted?: boolean;
  /** Single line with an ellipsis (and a native tooltip with the full text while cut), max 18rem. */
  truncate?: boolean;
  /** Clamp long content to this many lines with a "Show more" toggle (progressive disclosure). */
  clamp?: number;
  className?: string;
}

export interface DataTableSort {
  column: string | null;
  direction: SortDirection;
  onSort: (column: string) => void;
}

export interface DataTableProps<R> {
  rows: ReadonlyArray<R>;
  rowKey: (row: R) => string | number;
  columns: ReadonlyArray<DataTableColumn<R>>;
  /** Accessible name of the table. */
  label: string;
  /** Controlled (server) sort. Without it, columns with `sortValue` sort client-side. */
  sort?: DataTableSort;
  onRowClick?: (row: R) => void;
  /** A page is loading: rows dim and the table is marked busy, with no layout shift. */
  busy?: boolean;
  /** Extra classes for a row (for example to emphasize the viewer's own row). */
  rowClassName?: (row: R) => string | undefined;
  /** Marks rows as selected: tinted with the selected surface and `aria-selected`. */
  isRowSelected?: (row: R) => boolean;
  className?: string;
}

/** Native tooltip with the full text, only while the cell is actually cut. */
function titleWhenCut(event: PointerEvent<HTMLElement>) {
  const el = event.currentTarget;
  if (el.scrollWidth > el.clientWidth) el.title = el.textContent ?? '';
  else el.removeAttribute('title');
}

/**
 * The platform data grid (the Admin Labs look): plain rows on the page surface, mono column
 * headers, hover tint, no card and no inner scroll viewer. The table always fits its container:
 * cells wrap, and columns marked `hideBelow` drop out on narrow screens. Pair it with
 * `Pagination` so long lists never render unbounded.
 */
export function DataTable<R>({
  rows,
  rowKey,
  columns,
  label,
  sort,
  onRowClick,
  busy = false,
  rowClassName,
  isRowSelected,
  className,
}: DataTableProps<R>) {
  const [localColumn, setLocalColumn] = useState<string | null>(null);
  const [localDirection, setLocalDirection] = useState<SortDirection>('asc');

  const activeColumn = sort ? sort.column : localColumn;
  const direction = sort ? sort.direction : localDirection;
  const onSort = (column: string) => {
    if (sort) {
      sort.onSort(column);
      return;
    }
    if (localColumn === column) setLocalDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setLocalColumn(column);
      setLocalDirection('asc');
    }
  };

  const visibleRows = useMemo(() => {
    if (sort || localColumn === null) return rows;
    const column = columns.find((c) => c.id === localColumn);
    if (!column?.sortValue) return rows;
    const value = column.sortValue;
    return [...rows].sort((a, b) => {
      const va = value(a) ?? '';
      const vb = value(b) ?? '';
      if (va < vb) return localDirection === 'asc' ? -1 : 1;
      if (va > vb) return localDirection === 'asc' ? 1 : -1;
      return 0;
    });
  }, [rows, columns, sort, localColumn, localDirection]);

  const cellClass = (column: DataTableColumn<R>) =>
    cn(
      'data-table__cell',
      column.align === 'end' && 'data-table__cell--end',
      column.nowrap && 'data-table__cell--nowrap',
      column.muted && 'data-table__cell--muted',
      column.truncate && 'data-table__cell--truncate',
      column.hideBelow && `data-table__hide-${column.hideBelow}`,
      column.className,
    );

  const onRowKey = (event: KeyboardEvent<HTMLTableRowElement>, row: R) => {
    if (!onRowClick || event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onRowClick(row);
    }
  };

  return (
    <table className={cn('data-table', className)} aria-label={label} aria-busy={busy || undefined}>
      <thead>
        <tr>
          {columns.map((column) => {
            const headClass = cn(
              'data-table__head',
              column.align === 'end' && 'data-table__cell--end',
              column.hideBelow && `data-table__hide-${column.hideBelow}`,
            );
            const content = column.srOnlyHeader ? (
              <span className="sr-only">{column.header}</span>
            ) : (
              column.header
            );
            const sortable = sort ? column.sortable : column.sortValue !== undefined;
            return sortable ? (
              <SortableHeader<string>
                key={column.id}
                column={column.id}
                activeColumn={activeColumn}
                direction={direction}
                onSort={onSort}
                className={headClass}
              >
                {content}
              </SortableHeader>
            ) : (
              <th key={column.id} scope="col" className={headClass}>
                {content}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody className="enter-stagger">
        {visibleRows.map((row) => (
          <tr
            key={rowKey(row)}
            className={cn('data-table__row', rowClassName?.(row))}
            data-selected={isRowSelected?.(row) ? 'true' : undefined}
            aria-selected={isRowSelected ? isRowSelected(row) : undefined}
            data-clickable={onRowClick ? 'true' : undefined}
            tabIndex={onRowClick ? 0 : undefined}
            onClick={
              onRowClick
                ? (event) => {
                    if ((event.target as Element).closest('a, button, input, label')) return;
                    onRowClick(row);
                  }
                : undefined
            }
            onKeyDown={onRowClick ? (event) => onRowKey(event, row) : undefined}
          >
            {columns.map((column) => (
              <td
                key={column.id}
                className={cellClass(column)}
                onPointerEnter={column.truncate ? titleWhenCut : undefined}
              >
                {column.clamp ? (
                  <Clamp lines={column.clamp}>{column.render(row)}</Clamp>
                ) : (
                  column.render(row)
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * Search, tab switcher, filters and actions above a DataTable, in ONE row that only wraps when the
 * width runs out. Put a `TabSwitcher` that filters the same list directly inside it (do not wrap
 * it in another element); wrap trailing actions in `<div className="data-toolbar__end">`.
 */
export function DataToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('data-toolbar', className)}>{children}</div>;
}

export default DataTable;
