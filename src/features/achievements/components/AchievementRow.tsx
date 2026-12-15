import { Icon } from '@/shared/components';
import { formatDate } from '@/shared/utils';

// SCR-F7-01 single achievement row: glyph, name, description, points
// awarded and unlock date. Ordered by the page (unlocked first, newest first);
// a null `unlockedAt` renders the locked (not yet earned) state.

interface AchievementRowProps {
  name: string;
  description?: string | null;
  pointsAwarded: number;
  unlockedAt: string | null;
}

export function AchievementRow({
  name,
  description,
  pointsAwarded,
  unlockedAt,
}: AchievementRowProps) {
  const unlocked = unlockedAt !== null;
  return (
    <div className={`achievement-row flat-tile${unlocked ? '' : ' achievement-row--locked'}`}>
      <div className="achievement-row__icon">
        <Icon name={unlocked ? 'trophy' : 'lock'} size={22} />
      </div>
      <div className="achievement-row__body">
        <div className="achievement-row__header">
          <h3 className="achievement-row__name">{name}</h3>
          <span className="achievement-row__points">
            {unlocked ? `+${pointsAwarded} pts` : `${pointsAwarded} pts`}
          </span>
        </div>
        {description ? <p className="achievement-row__description">{description}</p> : null}
        <p className="achievement-row__meta">
          {unlocked ? `Unlocked ${formatDate(unlockedAt)}` : 'Not yet unlocked'}
        </p>
      </div>
    </div>
  );
}

export default AchievementRow;
