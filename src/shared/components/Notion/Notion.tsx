import { useId, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Collapsible, DisclosureChevron } from '@/shared/components/Collapsible';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorState } from '@/shared/components/ErrorState';
import { Icon, type IconName } from '@/shared/components/Icon';
import { Skeleton } from '@/shared/components/Skeleton';
import {
  SortableHeader,
  type SortDirection,
} from '@/shared/components/SortableHeader/SortableHeader';
import { TabSwitcher, type TabSwitcherItem } from '@/shared/components/TabSwitcher';
import { useCountUp } from '@/shared/hooks';
import { cn } from '@/shared/utils';
import './Notion.css';

/* ─── NotionPage ───────────────────────────────────────────────────────── */

export interface NotionPageProps {
  children: ReactNode;
  /** Optional right rail (properties, quick links). Stacks under the main column on narrow screens. */
  rail?: ReactNode;
  className?: string;
}

/** Single generous column (max 60rem) with an optional right rail. */
export function NotionPage({ children, rail, className }: NotionPageProps) {
  return (
    <div className={cn('notion-page', className)} data-rail={rail ? 'true' : undefined}>
      <div className="notion-page__main">{children}</div>
      {rail ? <aside className="notion-page__rail">{rail}</aside> : null}
    </div>
  );
}

/* ─── NotionTitle ──────────────────────────────────────────────────────── */

export interface NotionTitleProps {
  icon: IconName;
  title: string;
  description?: string;
  /** Right-aligned actions (Buttons). */
  actions?: ReactNode;
}

/** Page icon in a soft square, big title and a one-line description. */
export function NotionTitle({ icon, title, description, actions }: NotionTitleProps) {
  return (
    <header className="notion-title">
      <span className="notion-title__icon" aria-hidden="true">
        <Icon name={icon} size={30} />
      </span>
      <div className="notion-title__row">
        <h1 className="notion-title__heading">{title}</h1>
        {actions}
      </div>
      {description ? <p className="notion-title__description">{description}</p> : null}
    </header>
  );
}

/* ─── PropertyList ─────────────────────────────────────────────────────── */

export interface PropertyItem {
  label: string;
  value: ReactNode;
  icon?: IconName;
}

/** Key/value rows with no lines; the label is secondary text. */
export function PropertyList({
  items,
  className,
}: {
  items: ReadonlyArray<PropertyItem>;
  className?: string;
}) {
  return (
    <dl className={cn('notion-properties', className)}>
      {items.map((item) => (
        <div key={item.label} className="notion-property">
          <dt className="notion-property__label">
            {item.icon ? <Icon name={item.icon} size={16} /> : null}
            {item.label}
          </dt>
          <dd className="notion-property__value">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* ─── Callout ──────────────────────────────────────────────────────────── */

export interface CalloutProps {
  icon?: IconName;
  title?: string;
  children?: ReactNode;
  tone?: 'neutral' | 'warning' | 'danger';
  action?: ReactNode;
}

/** Soft surface with an icon: a note, warning or next step. */
export function Callout({
  icon = 'info',
  title,
  children,
  tone = 'neutral',
  action,
}: CalloutProps) {
  return (
    <div
      className="notion-callout"
      data-tone={tone}
      role={tone === 'neutral' ? undefined : 'status'}
    >
      <Icon name={icon} size={20} className="notion-callout__icon" />
      <div className="notion-callout__body">
        {title ? <span className="notion-callout__title">{title}</span> : null}
        {children ? <span className="notion-callout__text">{children}</span> : null}
      </div>
      {action}
    </div>
  );
}

/* ─── ToggleBlock ──────────────────────────────────────────────────────── */

export interface ToggleBlockProps {
  title: string;
  icon?: IconName;
  count?: number;
  defaultOpen?: boolean;
  /** Dims the trigger and marks it busy while its content loads. */
  busy?: boolean;
  children: ReactNode;
}

/** Heading that expands to its content (Collapsible with chevron swap). */
export function ToggleBlock({
  title,
  icon,
  count,
  defaultOpen = true,
  busy = false,
  children,
}: ToggleBlockProps) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section>
      <button
        type="button"
        className="notion-toggle__trigger state-layer"
        aria-expanded={open}
        aria-controls={bodyId}
        aria-busy={busy || undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <DisclosureChevron open={open} size={20} />
        {icon ? <Icon name={icon} size={20} /> : null}
        <span>{title}</span>
        {count !== undefined ? <span className="notion-toggle__count">{count}</span> : null}
      </button>
      <Collapsible id={bodyId} open={open}>
        <div className="notion-toggle__body">{children}</div>
      </Collapsible>
    </section>
  );
}

/* ─── StatBlocks ───────────────────────────────────────────────────────── */

export interface StatBlockItem {
  label: string;
  /** Numbers count up and are locale-formatted; other nodes render as given. */
  value: ReactNode;
  /** Makes the stat a link. */
  href?: string;
  /** Makes the stat a button. Ignored when `href` is set. */
  onClick?: () => void;
}

function StatValue({ value }: { value: ReactNode }) {
  const counted = useCountUp(typeof value === 'number' ? value : null);
  return (
    <span className="notion-stat__value">
      {typeof value === 'number' ? (counted ?? value).toLocaleString() : value}
    </span>
  );
}

/** Plain large numbers with a caption. Stats with `href` or `onClick` are interactive. */
export function StatBlocks({
  items,
  loading = false,
}: {
  items: ReadonlyArray<StatBlockItem>;
  loading?: boolean;
}) {
  return (
    <div className="notion-stats" aria-busy={loading || undefined}>
      {items.map((item) => {
        const body = (
          <>
            {loading ? <Skeleton width="4rem" height="2rem" /> : <StatValue value={item.value} />}
            <span className="notion-stat__caption">
              {item.label}
              {item.href || item.onClick ? (
                <Icon name="arrow-right" size={14} className="notion-stat__arrow" />
              ) : null}
            </span>
          </>
        );
        if (item.href && !loading) {
          return (
            <Link
              key={item.label}
              to={item.href}
              className="notion-stat state-layer"
              data-interactive="true"
            >
              {body}
            </Link>
          );
        }
        if (item.onClick && !loading) {
          return (
            <button
              key={item.label}
              type="button"
              className="notion-stat state-layer"
              data-interactive="true"
              onClick={item.onClick}
            >
              {body}
            </button>
          );
        }
        return (
          <div key={item.label} className="notion-stat">
            {body}
          </div>
        );
      })}
    </div>
  );
}

/* ─── QuickAdd / CommandHint / BlockList ───────────────────────────────── */

export interface QuickAddProps {
  label: string;
  onClick: () => void;
  busy?: boolean;
  disabled?: boolean;
}

/** "+ New ..." row that brightens when its block is hovered. */
export function QuickAdd({ label, onClick, busy = false, disabled = false }: QuickAddProps) {
  return (
    <button
      type="button"
      className="notion-add state-layer"
      onClick={onClick}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
    >
      <Icon name="plus" size={16} />
      {label}
    </button>
  );
}

/** Slash-like hint, for example `CommandHint keys="/" label="to jump to a class"`. */
export function CommandHint({ keys, label }: { keys: string; label: string }) {
  return (
    <span className="notion-hint">
      <kbd>{keys}</kbd>
      {label}
    </span>
  );
}

export interface BlockListItem {
  id: string | number;
  icon?: IconName;
  title: ReactNode;
  meta?: ReactNode;
  /** Router path; renders a link row. */
  href?: string;
}

/** Plain list rows with hover surface (used for deadlines, announcements, people). */
export function BlockList({ items }: { items: ReadonlyArray<BlockListItem> }) {
  return (
    <ul className="notion-list">
      {items.map((item) => {
        const content = (
          <>
            {item.icon ? <Icon name={item.icon} size={18} /> : null}
            <span className="notion-list__item-main">{item.title}</span>
            {item.meta ? <span className="notion-list__item-meta">{item.meta}</span> : null}
          </>
        );
        return (
          <li key={item.id}>
            {item.href ? (
              <Link className="notion-list__item state-layer" to={item.href}>
                {content}
              </Link>
            ) : (
              <div className="notion-list__item">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Loading placeholder for a block. */
export function BlockSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="notion-skeleton" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height="2.25rem" />
      ))}
    </div>
  );
}

/* ─── DatabaseView ─────────────────────────────────────────────────────── */

export interface DatabaseColumn<R> {
  id: string;
  header: string;
  render: (row: R) => ReactNode;
  /** Presence makes the column sortable. */
  sortValue?: (row: R) => string | number | null;
  alignEnd?: boolean;
}

export interface DatabaseBoard<R> {
  columns: ReadonlyArray<{ id: string; label: string }>;
  groupOf: (row: R) => string;
  renderCard: (row: R) => ReactNode;
}

export interface DatabaseViewProps<R> {
  title: string;
  icon?: IconName;
  rows: ReadonlyArray<R>;
  rowKey: (row: R) => string | number;
  columns: ReadonlyArray<DatabaseColumn<R>>;
  /** Adds a board view and the table/board switcher. */
  board?: DatabaseBoard<R>;
  onRowClick?: (row: R) => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyTitle: string;
  emptyMessage?: string;
  addLabel?: string;
  onAdd?: () => void;
  addBusy?: boolean;
  className?: string;
}

type ViewId = 'table' | 'board';

const VIEW_TABS: ReadonlyArray<TabSwitcherItem<ViewId>> = [
  { id: 'table', label: 'Table', icon: 'list' },
  { id: 'board', label: 'Board', icon: 'layers' },
];

/** Inline database: sortable table view and an optional board view. */
export function DatabaseView<R>({
  title,
  icon,
  rows,
  rowKey,
  columns,
  board,
  onRowClick,
  loading = false,
  error = null,
  onRetry,
  emptyTitle,
  emptyMessage,
  addLabel,
  onAdd,
  addBusy,
  className,
}: DatabaseViewProps<R>) {
  const [view, setView] = useState<ViewId>('table');
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [direction, setDirection] = useState<SortDirection>('asc');

  const sorted = useMemo(() => {
    const column = columns.find((c) => c.id === sortColumn);
    if (!column?.sortValue) return rows;
    const get = column.sortValue;
    const factor = direction === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const av = get(a);
      const bv = get(b);
      if (av === bv) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return (av < bv ? -1 : 1) * factor;
    });
  }, [rows, columns, sortColumn, direction]);

  const onSort = (id: string) => {
    if (id === sortColumn) setDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortColumn(id);
      setDirection('asc');
    }
  };

  const activeView: ViewId = board ? view : 'table';

  return (
    <section className={cn('notion-db', className)} aria-busy={loading || undefined}>
      <div className="notion-db__bar">
        <h2 className="notion-db__title">
          {icon ? <Icon name={icon} size={22} /> : null}
          {title}
        </h2>
        {board ? (
          <TabSwitcher
            items={VIEW_TABS}
            value={view}
            onChange={setView}
            ariaLabel={`${title} view`}
            size="sm"
          />
        ) : null}
      </div>

      {loading ? (
        <BlockSkeleton rows={4} />
      ) : error ? (
        <ErrorState compact message={error} onRetry={onRetry} />
      ) : sorted.length === 0 ? (
        <EmptyState title={emptyTitle} message={emptyMessage} />
      ) : activeView === 'table' ? (
        <div className="notion-db__scroll">
          <table className="notion-db__table">
            <thead>
              <tr>
                {columns.map((column) =>
                  column.sortValue ? (
                    <SortableHeader
                      key={column.id}
                      column={column.id}
                      activeColumn={sortColumn}
                      direction={direction}
                      onSort={onSort}
                      className={column.alignEnd ? 'notion-db__cell-end' : undefined}
                    >
                      {column.header}
                    </SortableHeader>
                  ) : (
                    <th
                      key={column.id}
                      className={column.alignEnd ? 'notion-db__cell-end' : undefined}
                    >
                      {column.header}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {sorted.map((row) => (
                <tr
                  key={rowKey(row)}
                  className="notion-db__row"
                  data-clickable={onRowClick ? 'true' : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onClick={
                    onRowClick
                      ? (event) => {
                          if ((event.target as Element).closest('a, button')) return;
                          onRowClick(row);
                        }
                      : undefined
                  }
                  onKeyDown={
                    onRowClick
                      ? (event) => {
                          if (event.target === event.currentTarget && event.key === 'Enter')
                            onRowClick(row);
                        }
                      : undefined
                  }
                >
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={column.alignEnd ? 'notion-db__cell-end' : undefined}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : board ? (
        <div className="notion-board">
          {board.columns.map((column) => {
            const items = sorted.filter((row) => board.groupOf(row) === column.id);
            return (
              <div key={column.id} className="notion-board__column">
                <h3 className="notion-board__heading">
                  {column.label}
                  <span className="notion-toggle__count">{items.length}</span>
                </h3>
                {items.length === 0 ? <p className="notion-board__empty">Nothing here</p> : null}
                {items.map((row) => (
                  <div
                    key={rowKey(row)}
                    className={cn('notion-board__card', onRowClick && 'state-layer')}
                    data-clickable={onRowClick ? 'true' : undefined}
                    role={onRowClick ? 'button' : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick
                        ? (event) => {
                            if (event.key === 'Enter' || event.key === ' ') {
                              event.preventDefault();
                              onRowClick(row);
                            }
                          }
                        : undefined
                    }
                  >
                    {board.renderCard(row)}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ) : null}

      {onAdd && addLabel ? <QuickAdd label={addLabel} onClick={onAdd} busy={addBusy} /> : null}
    </section>
  );
}
