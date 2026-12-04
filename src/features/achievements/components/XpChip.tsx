import { Link } from 'react-router-dom';
import { Icon } from '@/shared/components/Icon';
import { Skeleton } from '@/shared/components/Skeleton';
import { ROUTES } from '@/shared/constants';
import { formatNumber, pluralize } from '@/shared/utils';
import { useCountUp } from '@/shared/hooks';
import { useGamificationSummary } from '../hooks/useGamificationSummary';

/** Top bar XP balance and streak, linked to Achievements. Hidden on error or without access. */
export function XpChip() {
  const { data, isPending, fetchStatus } = useGamificationSummary();
  const balance = useCountUp(data?.balance ?? null);

  // A disabled query (no gamification permission) never fetches, so render nothing.
  if (isPending && fetchStatus === 'idle') return null;
  if (isPending) {
    return <Skeleton width="4.5rem" height="2.25rem" className="shrink-0" />;
  }
  // Hidden on error; a failed background refetch keeps the last known balance.
  if (!data) return null;

  const streakDays = data.currentStreakDays;
  const label = `${formatNumber(data.balance)} XP${
    streakDays > 0 ? `, ${pluralize(streakDays, 'day', 'days')} streak` : ''
  }`;

  return (
    <Link to={ROUTES.ACHIEVEMENTS} className="app-chrome__xp" aria-label={label}>
      <Icon name="zap" size={16} />
      <span className="tabular-nums">{formatNumber(balance)}</span>
      {streakDays > 0 ? (
        <span className="app-chrome__xp-streak inline-flex items-center gap-1 tabular-nums">
          <Icon name="streak" size={16} />
          <span>{streakDays}</span>
        </span>
      ) : null}
    </Link>
  );
}
