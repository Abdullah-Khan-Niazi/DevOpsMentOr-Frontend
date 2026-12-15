import { useState } from 'react';
import { generatePath, Link } from 'react-router-dom';
import { DataTable, Icon, type DataTableColumn } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { formatNumber, getInitials, safeHttpUrl } from '@/shared/utils';

// SCR-F7-02/03/04 shared ranked table with column sorting, safe avatars, rank deltas and profile links.

export interface LeaderboardRow {
  userId: number;
  rank: number | null;
  name: string;
  username?: string | null;
  avatarUrl?: string | null;
  points: number;
  courseCompletionsCount?: number | null;
  rankDelta?: number | null;
  countryCode?: string | null;
}

interface LeaderboardTableProps {
  rows: LeaderboardRow[];
  isLoading: boolean;
  viewerUserId?: number | null;
  /** countryCode → display label (from the countries catalog). */
  countryLabels?: Map<string, string>;
  emptyTitle: string;
  emptyDescription?: string;
  showCourses?: boolean;
  showCountry?: boolean;
  /** Column header for the XP figure ('Total XP' or 'Season XP'). */
  pointsLabel?: string;
}

export function leaderboardInitials(name: string): string {
  return getInitials(name, '?');
}

export function LeaderboardAvatar({
  avatarUrl,
  name,
  className = 'leaderboard-table__avatar',
}: {
  avatarUrl?: string | null;
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const safeAvatar = !failed ? safeHttpUrl(avatarUrl) : null;

  return (
    <span className={className} aria-hidden="true">
      {safeAvatar ? (
        <img
          src={safeAvatar}
          alt=""
          width={48}
          height={48}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="leaderboard-table__avatar-img"
          onError={() => setFailed(true)}
        />
      ) : (
        leaderboardInitials(name)
      )}
    </span>
  );
}

export function RankDeltaBadge({ delta }: { delta?: number | null }) {
  if (!delta) return null;
  const up = delta > 0;
  return (
    <span
      className={`leaderboard-delta ${up ? 'leaderboard-delta--up' : 'leaderboard-delta--down'}`}
      title={up ? `Up ${delta} ranks` : `Down ${Math.abs(delta)} ranks`}
    >
      <Icon name={up ? 'arrow-up' : 'arrow-down'} size={12} />
      {Math.abs(delta)}
    </span>
  );
}

export function LeaderboardTable({
  rows,
  isLoading,
  viewerUserId,
  countryLabels,
  emptyTitle,
  emptyDescription,
  showCourses = true,
  showCountry = true,
  pointsLabel = 'Points',
}: LeaderboardTableProps) {
  if (isLoading) {
    return (
      <div aria-hidden="true">
        <div className="leaderboard-table--skeleton" />
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="leaderboard-empty">
        <h3 className="leaderboard-empty__title">{emptyTitle}</h3>
        {emptyDescription ? (
          <p className="leaderboard-empty__description">{emptyDescription}</p>
        ) : null}
      </div>
    );
  }

  const columns: DataTableColumn<LeaderboardRow>[] = [
    {
      id: 'rank',
      header: 'Rank',
      nowrap: true,
      className: 'leaderboard-table__rank',
      sortValue: (row) => row.rank ?? Number.MAX_SAFE_INTEGER,
      render: (row) => (
        <>
          <span aria-label={row.rank === null ? 'Unranked' : undefined}>
            {row.rank !== null ? `#${row.rank}` : '-'}
          </span>
          <RankDeltaBadge delta={row.rankDelta} />
        </>
      ),
    },
    {
      id: 'name',
      header: 'Learner',
      sortValue: (row) => row.name.toLowerCase(),
      render: (row) => (
        <span className="leaderboard-table__learner">
          <LeaderboardAvatar avatarUrl={row.avatarUrl} name={row.name} />
          <span className="min-w-0">
            <Link
              to={generatePath(ROUTES.PROFILE_VIEW, { userId: String(row.userId) })}
              className="leaderboard-table__name-link ugc"
            >
              {row.name}
            </Link>
            {row.username ? (
              <span className="leaderboard-table__username">@{row.username}</span>
            ) : null}
            {row.userId === viewerUserId ? (
              <span className="leaderboard-table__self-label">You</span>
            ) : null}
          </span>
        </span>
      ),
    },
  ];
  if (showCourses) {
    columns.push({
      id: 'courses',
      header: 'Courses',
      hideBelow: 'md',
      align: 'end',
      muted: true,
      sortValue: (row) => row.courseCompletionsCount ?? 0,
      render: (row) =>
        row.courseCompletionsCount !== undefined && row.courseCompletionsCount !== null
          ? formatNumber(row.courseCompletionsCount)
          : '–',
    });
  }
  columns.push({
    id: 'points',
    header: pointsLabel,
    align: 'end',
    nowrap: true,
    className: 'font-semibold',
    sortValue: (row) => row.points,
    render: (row) => `${formatNumber(row.points)} XP`,
  });
  if (showCountry) {
    columns.push({
      id: 'country',
      header: 'Country',
      hideBelow: 'sm',
      muted: true,
      sortValue: (row) => row.countryCode ?? '',
      render: (row) =>
        (row.countryCode ? countryLabels?.get(row.countryCode) : undefined) ??
        row.countryCode ??
        '–',
    });
  }

  return (
    <DataTable
      label="Leaderboard"
      className="leaderboard-grid"
      rows={rows}
      rowKey={(row) => row.userId}
      columns={columns}
      rowClassName={(row) =>
        row.userId === viewerUserId ? 'leaderboard-table__self-row' : undefined
      }
    />
  );
}

export default LeaderboardTable;
