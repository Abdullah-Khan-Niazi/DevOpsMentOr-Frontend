import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { listUpdate, useOptimisticMutation } from '@/shared/hooks';
import type { SeasonDto } from '@/features/leaderboard/types';
import { leaderboardService } from '@/features/leaderboard/services';
import { adminGamificationService } from '../services';
import type { AchievementDto } from '@/features/achievements/types';
import type {
  BadgeDto,
  CreateAchievementPayload,
  CreateBadgePayload,
  CreateSeasonPayload,
  PointsAdjustPayload,
  UpdateAchievementPayload,
  UpdateBadgePayload,
  UpdateSeasonPayload,
} from '../types';

export function useAdminBadges() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEYS.adminGamification.badges,
    queryFn: () => adminGamificationService.listBadges(),
    retry: false,
  });

  const create = useMutation({
    mutationFn: (payload: CreateBadgePayload) => adminGamificationService.createBadge(payload),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminGamification.badges }),
  });

  const update = useMutation({
    mutationFn: ({ badgeId, payload }: { badgeId: number; payload: UpdateBadgePayload }) =>
      adminGamificationService.updateBadge(badgeId, payload),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminGamification.badges }),
  });

  /** Hide / show a badge: the row flips at once and rolls back with a toast on failure. */
  const toggleHidden = useOptimisticMutation<
    { badgeId: number; isHidden: boolean },
    unknown,
    BadgeDto[]
  >({
    mutationFn: ({ badgeId, isHidden }) =>
      adminGamificationService.updateBadge(badgeId, { isHidden }),
    queryKey: QUERY_KEYS.adminGamification.badges,
    apply: (old, { badgeId, isHidden }) =>
      listUpdate(
        old,
        (b) => b.badgeId === badgeId,
        (b) => ({ ...b, isHidden }),
      ),
  });

  return { query, create, update, toggleHidden };
}

export function useAdminAchievements() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEYS.adminGamification.achievements,
    queryFn: () => adminGamificationService.listAchievements(),
    retry: false,
  });

  const create = useMutation({
    mutationFn: (payload: CreateAchievementPayload) =>
      adminGamificationService.createAchievement(payload),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminGamification.achievements }),
  });

  const update = useMutation({
    mutationFn: ({
      achievementId,
      payload,
    }: {
      achievementId: number;
      payload: UpdateAchievementPayload;
    }) => adminGamificationService.updateAchievement(achievementId, payload),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminGamification.achievements }),
  });

  const toggleActive = useOptimisticMutation<
    { achievementId: number; isActive: boolean },
    unknown,
    AchievementDto[]
  >({
    mutationFn: ({ achievementId, isActive }) =>
      adminGamificationService.updateAchievement(achievementId, { isActive }),
    queryKey: QUERY_KEYS.adminGamification.achievements,
    apply: (old, { achievementId, isActive }) =>
      listUpdate(
        old,
        (a) => a.achievementId === achievementId,
        (a) => ({ ...a, isActive }),
      ),
  });

  return { query, create, update, toggleActive };
}

export function useAdminSeasons() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEYS.adminGamification.seasons,
    queryFn: () => leaderboardService.listSeasons(),
    retry: false,
  });

  const create = useMutation({
    mutationFn: (payload: CreateSeasonPayload) => adminGamificationService.createSeason(payload),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminGamification.seasons }),
  });

  const update = useMutation({
    mutationFn: ({ seasonId, payload }: { seasonId: number; payload: UpdateSeasonPayload }) =>
      adminGamificationService.updateSeason(seasonId, payload),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminGamification.seasons }),
  });

  const toggleActive = useOptimisticMutation<
    { seasonId: number; isActive: boolean },
    unknown,
    SeasonDto[]
  >({
    mutationFn: ({ seasonId, isActive }) =>
      adminGamificationService.updateSeason(seasonId, { isActive }),
    queryKey: QUERY_KEYS.adminGamification.seasons,
    apply: (old, { seasonId, isActive }) =>
      listUpdate(
        old,
        (s) => s.seasonId === seasonId,
        (s) => ({ ...s, isActive }),
      ),
  });

  return { query, create, update, toggleActive };
}

export function useAdjustPoints() {
  return useMutation({
    mutationFn: (payload: PointsAdjustPayload) => adminGamificationService.adjustPoints(payload),
  });
}

export function useInvalidateCertificate() {
  return useMutation({
    mutationFn: (certId: number) => adminGamificationService.invalidateCertificate(certId),
  });
}

export function useRecomputeLeaderboard() {
  return useMutation({
    mutationFn: () => adminGamificationService.recomputeLeaderboard(),
  });
}
