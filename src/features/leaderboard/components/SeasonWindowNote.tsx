import { useEffect, useState } from 'react';
import { Icon } from '@/shared/components';

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

interface SeasonWindow {
  startDate: string;
  endDate: string;
}

/** "Starts Dec 1", "Ends in 12 days", "Ends today" or "Ended". */
function seasonWindowLabel(season: SeasonWindow, now: number): string {
  const start = new Date(season.startDate).getTime();
  const end = new Date(season.endDate).getTime();
  if (now < start) {
    return `Starts ${new Date(season.startDate).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
    })}`;
  }
  const daysLeft = Math.ceil((end - now) / DAY_MS);
  if (daysLeft >= 1) return `Ends in ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`;
  return 'Ended';
}

/** Season window beside the season selector. Refreshes every minute while a season is shown. */
export function SeasonWindowNote({ season }: { season: SeasonWindow | null }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!season) return;
    const interval = window.setInterval(() => setNow(Date.now()), MINUTE_MS);
    return () => window.clearInterval(interval);
  }, [season]);

  if (!season) return null;

  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      <Icon name="calendar" size={16} />
      {seasonWindowLabel(season, now)}
    </span>
  );
}

export default SeasonWindowNote;
