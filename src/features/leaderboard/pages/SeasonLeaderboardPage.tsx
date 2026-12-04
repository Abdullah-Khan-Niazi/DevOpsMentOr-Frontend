import { useParams } from 'react-router-dom';
import { LeaderboardPage } from './LeaderboardPage';

// SCR-F7-03: season standings deep link (`/leaderboard/season/:seasonId`). Renders the
// unified leaderboard on its Season tab with this season preselected, so the podium,
// standing bar, table and season window note match `/leaderboard?tab=season`.

export function SeasonLeaderboardPage() {
  const { seasonId } = useParams<{ seasonId: string }>();
  const parsed = seasonId ? Number(seasonId) : Number.NaN;

  return (
    <LeaderboardPage
      defaultTab="season"
      initialSeasonId={Number.isFinite(parsed) ? parsed : undefined}
    />
  );
}

export default SeasonLeaderboardPage;
