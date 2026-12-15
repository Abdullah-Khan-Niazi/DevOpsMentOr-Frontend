import { useCountUp } from '@/shared/hooks';
import { formatNumber } from '@/shared/utils';

// SCR-F7-01 stats strip: 4 raised tiles with accent figures. Every figure is a number
// ticker (shared useCountUp), so a change counts to its new value. Loading renders the
// same tile grid with skeleton figures so layout never jumps (guidelines §4).

interface StatsBarProps {
  pointsBalance: number | null;
  globalRank: number | null;
  badgeCount: number | null;
  streakDays: number | null;
  isLoading: boolean;
}

function StatTile({
  label,
  value,
  isLoading,
  accent = false,
}: {
  label: string;
  value: string;
  isLoading: boolean;
  accent?: boolean;
}) {
  return (
    <div className="stats-bar__tile flat-tile">
      <span className="stats-bar__label">{label}</span>
      {isLoading ? (
        <span className="stats-bar__skeleton" aria-hidden="true" />
      ) : (
        <span
          className={`stats-bar__value tabular-nums${accent ? ' stats-bar__value--accent' : ''}`}
        >
          {value}
        </span>
      )}
    </div>
  );
}

export function StatsBar({
  pointsBalance,
  globalRank,
  badgeCount,
  streakDays,
  isLoading,
}: StatsBarProps) {
  const points = useCountUp(pointsBalance);
  const rank = useCountUp(globalRank);
  const badges = useCountUp(badgeCount);
  const streak = useCountUp(streakDays);

  return (
    <div className="stats-bar enter-stagger">
      <StatTile
        label="Points balance"
        value={points === null ? '–' : formatNumber(points)}
        isLoading={isLoading}
        accent
      />
      <StatTile
        label="Global rank"
        value={rank === null ? '–' : `#${formatNumber(rank)}`}
        isLoading={isLoading}
      />
      <StatTile
        label="Badges"
        value={badges === null ? '–' : formatNumber(badges)}
        isLoading={isLoading}
      />
      <StatTile
        label="Streak days"
        value={streak === null ? '–' : formatNumber(streak)}
        isLoading={isLoading}
      />
    </div>
  );
}

export default StatsBar;
