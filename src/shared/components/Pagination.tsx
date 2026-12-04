import { Button } from '@/shared/components/Button';

export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** A page is being fetched: both buttons are inert and the range is marked busy (no layout shift). */
  isLoading?: boolean;
}

/**
 * Previous / Next pager. Buttons use the system Button (disabled at the ends, busy while
 * loading). The page label re-enters with a fade-through when the page changes.
 */
export function Pagination({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  isLoading = false,
}: PaginationProps) {
  if (totalPages <= 1) {
    return null;
  }

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label="Pagination"
      aria-busy={isLoading || undefined}
      className="flex flex-wrap items-center justify-between gap-3 px-1 pb-2 pt-4"
    >
      <p key={`${from}-${to}`} className="motion-fade-through text-sm text-muted tabular-nums">
        Showing {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          iconName="chevron-left"
          disabled={page <= 1 || isLoading}
          onClick={() => onPageChange(page - 1)}
        >
          Previous
        </Button>
        <span
          key={page}
          className="motion-fade-through text-sm text-muted-foreground tabular-nums"
          aria-live="polite"
        >
          Page {page} of {totalPages}
        </span>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          iconName="chevron-right"
          iconPosition="right"
          disabled={page >= totalPages || isLoading}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}

export default Pagination;
