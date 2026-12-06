import { Fragment } from 'react';
import { Icon } from '@/shared/components';
import { breadcrumbs } from '../utils';

export interface MediaBreadcrumbProps {
  prefix: string;
  onNavigate: (prefix: string) => void;
}

/** Folder trail for the media browser; every entry navigates to its level. */
export function MediaBreadcrumb({ prefix, onNavigate }: MediaBreadcrumbProps) {
  const trail = breadcrumbs(prefix);
  return (
    <nav aria-label="Folder path" className="min-w-0">
      <ol className="flex min-w-0 flex-wrap items-center gap-1 text-sm">
        {trail.map((entry, index) => {
          const isLast = index === trail.length - 1;
          return (
            <Fragment key={entry.prefix}>
              {index > 0 ? <Icon name="chevron-right" size={14} className="text-muted" /> : null}
              <li className="min-w-0">
                {isLast ? (
                  <span aria-current="page" className="truncate font-medium">
                    {entry.label}
                  </span>
                ) : (
                  <button
                    type="button"
                    className="truncate rounded px-1 text-muted hover:text-foreground"
                    onClick={() => onNavigate(entry.prefix)}
                  >
                    {entry.label}
                  </button>
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
