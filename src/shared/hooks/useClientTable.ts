import { useMemo, useState } from 'react';
import type { DataTableColumn, DataTableSort } from '@/shared/components/DataTable/DataTable';
import type { SortDirection } from '@/shared/components/SortableHeader/SortableHeader';

export interface ClientTablePagination {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export interface UseClientTableOptions {
  pageSize?: number;
  /** Changing this (for example the serialized filters) returns to page 1. */
  resetKey?: string;
}

export interface ClientTable<R> {
  /** The rows of the current page, sorted across the whole list. */
  rows: R[];
  /** The columns, with every column that has a `sortValue` marked sortable. */
  columns: DataTableColumn<R>[];
  /** Controlled sort for `DataTable`: sorting covers every page, not just the visible one. */
  sort: DataTableSort;
  /** Spread into `Pagination`. */
  pagination: ClientTablePagination;
}

/**
 * Sort and page a fully loaded (bounded) list for `DataTable` + `Pagination`. Sorting runs on the
 * whole list before slicing, the page resets when `resetKey` changes, and it clamps when the list
 * shrinks (for example after deleting the last row of the last page).
 */
export function useClientTable<R>(
  allRows: ReadonlyArray<R>,
  columns: ReadonlyArray<DataTableColumn<R>>,
  { pageSize = 20, resetKey = '' }: UseClientTableOptions = {},
): ClientTable<R> {
  const [page, setPage] = useState(1);
  const [lastResetKey, setLastResetKey] = useState(resetKey);
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [direction, setDirection] = useState<SortDirection>('asc');

  if (lastResetKey !== resetKey) {
    setLastResetKey(resetKey);
    setPage(1);
  }

  const sortableColumns = useMemo(
    () => columns.map((column) => ({ ...column, sortable: column.sortValue !== undefined })),
    [columns],
  );

  const sorted = useMemo(() => {
    const column = sortColumn === null ? undefined : columns.find((c) => c.id === sortColumn);
    if (!column?.sortValue) return [...allRows];
    const value = column.sortValue;
    return [...allRows].sort((a, b) => {
      const va = value(a) ?? '';
      const vb = value(b) ?? '';
      if (va < vb) return direction === 'asc' ? -1 : 1;
      if (va > vb) return direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [allRows, columns, sortColumn, direction]);

  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, totalPages);

  return {
    rows: sorted.slice((current - 1) * pageSize, current * pageSize),
    columns: sortableColumns,
    sort: {
      column: sortColumn,
      direction,
      onSort: (column) => {
        if (sortColumn === column) setDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
        else {
          setSortColumn(column);
          setDirection('asc');
        }
        setPage(1);
      },
    },
    pagination: { page: current, pageSize, total, totalPages, onPageChange: setPage },
  };
}
