import '../styles/achievements.css';
import { useMemo, useState } from 'react';
import {
  Button,
  type ButtonStatus,
  DataTable,
  type DataTableColumn,
  EmptyState,
  ErrorState,
  Icon,
  type IconName,
  InlineAlert,
  PageHeader,
  Pagination,
  TabPanel,
  TabSwitcher,
  type TabSwitcherItem,
  XpDelta,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useUrlState } from '@/shared/hooks';
import { formatDate, safeHttpUrl } from '@/shared/utils';
import { AchievementRow } from '../components/AchievementRow';
import { BadgeCard } from '../components/BadgeCard';
import { CertificateCard } from '../components/CertificateCard';
import { StatsBar } from '../components/StatsBar';
import { describeAchievementGoal } from '../utils';
import {
  useAchievementCatalog,
  useBadgeCatalog,
  useCertificateDownload,
  useGamificationProfile,
  usePointsHistory,
} from '../hooks/useGamification';
import type { BadgeType, PointsHistoryDto, PointsSourceType } from '../types';
import {
  AchievementListSkeleton,
  AchievementsPageSkeleton,
  BadgeGridSkeleton,
  XpHistorySkeleton,
} from './AchievementsPageSkeleton';

const POINTS_PAGE_SIZE = 25;
const RECENT_ACHIEVEMENT_COUNT = 3;

const ACHIEVEMENT_TABS = ['overview', 'badges', 'achievements', 'history', 'certificates'] as const;
type AchievementTab = (typeof ACHIEVEMENT_TABS)[number];

const TABS: ReadonlyArray<TabSwitcherItem<AchievementTab>> = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'badges', label: 'Badges', icon: 'medal' },
  { id: 'achievements', label: 'Achievements', icon: 'trophy' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'certificates', label: 'Certificates', icon: 'award' },
];

/** Award kind of an XP history row (`GET /gamification/points/history`); old rows read as `legacy`. */
type XpHistoryEntry = PointsHistoryDto & { kind?: string };

const KIND_ICONS: Record<string, IconName> = {
  lab_step: 'lab',
  lab_done: 'task',
  lab_hint: 'hint',
  lab_wrong: 'x-circle',
  lab_guess: 'warning',
  quiz_wrong: 'x-circle',
  quiz_guess: 'warning',
  quiz_hint: 'hint',
  quiz_pass: 'quiz',
  lesson: 'lesson',
  module: 'module',
  course: 'course',
  achievement: 'medal',
  badge: 'award',
  daily: 'streak',
  admin: 'shield',
  legacy: 'history',
};

/** Fallback copy for legacy XP rows that have no `description`. */
const SOURCE_LABELS: Record<PointsSourceType, string> = {
  machine_own: 'Machine owned',
  challenge_solve: 'Challenge solved',
  course_complete: 'Course completed',
  achievement: 'Achievement unlocked',
  daily_bonus: 'Daily bonus',
  admin_adjustment: 'Admin adjustment',
  penalty: 'Penalty',
};

const XP_COLUMNS: DataTableColumn<XpHistoryEntry>[] = [
  {
    id: 'date',
    header: 'Date',
    nowrap: true,
    muted: true,
    render: (entry) => formatDate(entry.createdAt),
  },
  {
    id: 'event',
    header: 'Event',
    render: (entry) => (
      <span className="inline-flex items-start gap-2">
        <Icon
          name={KIND_ICONS[entry.kind ?? 'legacy'] ?? 'history'}
          size={16}
          className="mt-0.5 shrink-0"
        />
        <span>{entry.description ?? SOURCE_LABELS[entry.sourceType]}</span>
      </span>
    ),
  },
  {
    id: 'xp',
    header: 'XP',
    align: 'end',
    render: (entry) =>
      entry.pointsChange === 0 ? (
        <span className="text-muted">No change</span>
      ) : (
        <XpDelta delta={entry.pointsChange} />
      ),
  },
  {
    id: 'balance',
    header: 'Balance',
    align: 'end',
    hideBelow: 'sm',
    render: (entry) => entry.pointsBalanceAfter,
  },
];

/** SCR-F7-01: learner achievements, badges, XP history and certificates (URL-driven tabs). */
export function AchievementsPage() {
  const [tab, setTab] = useUrlState<AchievementTab>('tab', ACHIEVEMENT_TABS, 'overview');
  const [pointsPage, setPointsPage] = useState(1);

  const profile = useGamificationProfile();
  const badgeCatalog = useBadgeCatalog();
  const achievementCatalog = useAchievementCatalog();
  const pointsHistory = usePointsHistory(pointsPage);
  const download = useCertificateDownload();

  const earnedBadgeIds = useMemo(
    () => new Set(profile.data?.badges.map((badge) => badge.badgeId) ?? []),
    [profile.data],
  );

  const badgeItems = useMemo(() => {
    const earned = profile.data?.badges ?? [];
    const catalog = badgeCatalog.data ?? [];
    const byId = new Map(catalog.map((badge) => [badge.badgeId, badge]));
    const items: Array<{
      badgeId: number;
      badgeName: string;
      badgeType: BadgeType;
      iconUrl: string | null;
      description: string | null;
      awardedAt: string | null;
    }> = earned.map((badge) => ({
      badgeId: badge.badgeId,
      badgeName: badge.badgeName,
      badgeType: badge.badgeType,
      iconUrl: badge.iconUrl,
      description: byId.get(badge.badgeId)?.description ?? null,
      awardedAt: badge.awardedAt,
    }));
    for (const badge of catalog) {
      if (!earnedBadgeIds.has(badge.badgeId)) {
        items.push({
          badgeId: badge.badgeId,
          badgeName: badge.badgeName,
          badgeType: badge.badgeType,
          iconUrl: badge.iconUrl,
          description: badge.description,
          awardedAt: null,
        });
      }
    }
    return items;
  }, [profile.data, badgeCatalog.data, earnedBadgeIds]);

  const achievementItems = useMemo(() => {
    const unlocked = profile.data?.achievements ?? [];
    const catalog = achievementCatalog.data ?? [];
    const unlockedIds = new Set(unlocked.map((achievement) => achievement.achievementId));
    // Authors may leave the description empty: fall back to the goal in words, never raw JSON.
    const descriptions = new Map(
      catalog.map((achievement) => [
        achievement.achievementId,
        achievement.description?.trim() || describeAchievementGoal(achievement),
      ]),
    );
    const earned = [...unlocked]
      .sort((a, b) => b.unlockedAt.localeCompare(a.unlockedAt))
      .map((achievement) => ({
        achievementId: achievement.achievementId,
        name: achievement.name,
        pointsAwarded: achievement.pointsAwarded,
        unlockedAt: achievement.unlockedAt as string | null,
        description: descriptions.get(achievement.achievementId) ?? null,
      }));
    const locked = catalog
      .filter((achievement) => !unlockedIds.has(achievement.achievementId))
      .map((achievement) => ({
        achievementId: achievement.achievementId,
        name: achievement.name,
        pointsAwarded: achievement.pointsAwarded,
        unlockedAt: null as string | null,
        description: achievement.description?.trim() || describeAchievementGoal(achievement),
      }));
    return { earned, all: [...earned, ...locked] };
  }, [profile.data, achievementCatalog.data]);

  // The download result is shown on the certificate's own button and in an inline alert:
  // no toast, because the failure belongs to the certificate row the user just acted on.
  const onDownload = (certId: number): void => {
    download.mutate(certId, {
      onSuccess: (result) => {
        const url = safeHttpUrl(result.url);
        if (url) {
          window.open(url, '_blank', 'noopener,noreferrer');
        }
      },
    });
  };

  const downloadStatusFor = (certId: number): ButtonStatus => {
    if (download.variables !== certId) return 'idle';
    if (download.isPending) return 'loading';
    if (download.isError) return 'error';
    return 'idle';
  };

  if (profile.isLoading) {
    return <AchievementsPageSkeleton />;
  }

  if (profile.isError) {
    return (
      <div>
        <PageHeader title="Achievements" />
        <ErrorState
          title="Could not load your gamification profile"
          message={profile.error?.message ?? 'Unable to reach the gamification service.'}
          onRetry={() => void profile.refetch()}
        />
      </div>
    );
  }

  const data = profile.data;
  const recentAchievements = achievementItems.earned.slice(0, RECENT_ACHIEVEMENT_COUNT);
  const pointsItems = (pointsHistory.data?.items ?? []) as XpHistoryEntry[];
  const pointsTotalPages = Math.max(
    1,
    Math.ceil((pointsHistory.data?.total ?? 0) / POINTS_PAGE_SIZE),
  );

  return (
    <div>
      <PageHeader title="Achievements" />

      <div className="mt-6">
        <TabSwitcher
          items={TABS}
          value={tab}
          onChange={setTab}
          ariaLabel="Achievements sections"
          idPrefix="achievements"
        />
      </div>

      <div className="mt-6">
        <TabPanel idPrefix="achievements" id="overview" active={tab === 'overview'}>
          <div className="flex flex-col gap-6">
            <StatsBar
              pointsBalance={data?.points.balance ?? null}
              globalRank={data?.globalRank ?? null}
              badgeCount={data?.badges.length ?? null}
              streakDays={data?.currentStreakDays ?? null}
              isLoading={false}
            />
            <section className="flex flex-col gap-3">
              <h2 className="text-base font-semibold text-card-foreground">Recent achievements</h2>
              {recentAchievements.length === 0 ? (
                <EmptyState
                  title="No achievements unlocked yet"
                  message="Keep learning and completing labs to unlock achievements."
                  action={
                    <Button variant="secondary" href={ROUTES.LEARN}>
                      Start a course
                    </Button>
                  }
                />
              ) : (
                <div className="achievement-list enter-stagger">
                  {recentAchievements.map((achievement) => (
                    <AchievementRow
                      key={achievement.achievementId}
                      name={achievement.name}
                      description={achievement.description}
                      pointsAwarded={achievement.pointsAwarded}
                      unlockedAt={achievement.unlockedAt}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>
        </TabPanel>

        <TabPanel idPrefix="achievements" id="badges" active={tab === 'badges'}>
          {badgeCatalog.isLoading ? (
            <BadgeGridSkeleton />
          ) : badgeCatalog.isError ? (
            <ErrorState
              message={badgeCatalog.error?.message ?? 'Could not load the badge catalog.'}
              onRetry={() => void badgeCatalog.refetch()}
            />
          ) : badgeItems.length === 0 ? (
            <EmptyState
              title="No badges yet"
              message="Complete your first module to start collecting badges."
              action={
                <Button variant="secondary" href={ROUTES.LEARN}>
                  Start a course
                </Button>
              }
            />
          ) : (
            <div className="badge-grid enter-stagger">
              {badgeItems.map((badge) => (
                <BadgeCard
                  key={badge.badgeId}
                  badgeName={badge.badgeName}
                  badgeType={badge.badgeType}
                  iconUrl={badge.iconUrl}
                  awardedAt={badge.awardedAt}
                  description={badge.description}
                />
              ))}
            </div>
          )}
        </TabPanel>

        <TabPanel idPrefix="achievements" id="achievements" active={tab === 'achievements'}>
          {achievementCatalog.isLoading ? (
            <AchievementListSkeleton />
          ) : achievementCatalog.isError ? (
            <ErrorState
              message={
                achievementCatalog.error?.message ?? 'Could not load the achievement catalog.'
              }
              onRetry={() => void achievementCatalog.refetch()}
            />
          ) : achievementItems.all.length === 0 ? (
            <EmptyState
              title="No achievements unlocked yet"
              message="Keep learning and completing labs to unlock achievements."
              action={
                <Button variant="secondary" href={ROUTES.LEARN}>
                  Start a course
                </Button>
              }
            />
          ) : (
            <div className="achievement-list enter-stagger">
              {achievementItems.all.map((achievement) => (
                <AchievementRow
                  key={achievement.achievementId}
                  name={achievement.name}
                  description={achievement.description}
                  pointsAwarded={achievement.pointsAwarded}
                  unlockedAt={achievement.unlockedAt}
                />
              ))}
            </div>
          )}
        </TabPanel>

        <TabPanel idPrefix="achievements" id="history" active={tab === 'history'}>
          {pointsHistory.isLoading ? (
            <XpHistorySkeleton />
          ) : pointsHistory.isError ? (
            <ErrorState
              message={pointsHistory.error?.message ?? 'Could not load your XP history.'}
              onRetry={() => void pointsHistory.refetch()}
            />
          ) : pointsItems.length === 0 ? (
            <EmptyState
              title="No XP history yet"
              message="Points you earn from courses, labs and achievements will appear here."
              action={
                <Button variant="secondary" href={ROUTES.LEARN}>
                  Start a course
                </Button>
              }
            />
          ) : (
            <div>
              <DataTable
                label="XP history"
                rows={pointsItems}
                rowKey={(entry) => entry.historyId}
                columns={XP_COLUMNS}
              />
              <Pagination
                page={pointsPage}
                pageSize={POINTS_PAGE_SIZE}
                total={pointsHistory.data?.total ?? 0}
                totalPages={pointsTotalPages}
                onPageChange={setPointsPage}
              />
            </div>
          )}
        </TabPanel>

        <TabPanel idPrefix="achievements" id="certificates" active={tab === 'certificates'}>
          {(data?.certificates.length ?? 0) === 0 ? (
            <EmptyState
              title="No certificates yet"
              message="Finish a course to earn your first certificate."
              action={
                <Button variant="secondary" href={ROUTES.LEARN}>
                  Go to my courses
                </Button>
              }
            />
          ) : (
            <div className="flex flex-col gap-4">
              {download.isError ? (
                <InlineAlert tone="error" title="Couldn't start the download">
                  {`${(download.error as { message?: string } | null)?.message ?? 'The server did not return a download link.'} Try again from the certificate you chose.`}
                </InlineAlert>
              ) : null}
              <div className="certificate-list enter-stagger">
                {data?.certificates.map((certificate) => (
                  <CertificateCard
                    key={certificate.certificateId}
                    certificate={certificate}
                    downloadStatus={downloadStatusFor(certificate.certificateId)}
                    onDownload={onDownload}
                  />
                ))}
              </div>
            </div>
          )}
        </TabPanel>
      </div>
    </div>
  );
}

export default AchievementsPage;
