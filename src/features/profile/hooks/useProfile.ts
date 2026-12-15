import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { useOptimisticMutation } from '@/shared/hooks';
import type { ApiError } from '@/shared/types';
import { profileService } from '../services';
import type {
  Country,
  MeProfile,
  PublicProfile,
  SkillCatalogItem,
  UpdateProfilePayload,
  UserSkill,
} from '../types';

/** USR-01 + USR-10 (own view): full edit-profile data source. */
export function useMyProfile() {
  const meQuery = useQuery<MeProfile, ApiError>({
    queryKey: QUERY_KEYS.profile.me,
    queryFn: () => profileService.getMe(),
  });

  const profileQuery = useQuery<PublicProfile, ApiError>({
    queryKey: QUERY_KEYS.profile.public(meQuery.data?.userId ?? 0),
    queryFn: () => profileService.getPublicProfile(meQuery.data!.userId),
    enabled: Boolean(meQuery.data),
  });

  return {
    me: meQuery.data,
    profile: profileQuery.data,
    isLoading: meQuery.isLoading || profileQuery.isLoading,
    isError: meQuery.isError || profileQuery.isError,
    error: meQuery.error ?? profileQuery.error,
    refetch: () => {
      void meQuery.refetch();
      void profileQuery.refetch();
    },
  };
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, UpdateProfilePayload>({
    mutationFn: (payload) => profileService.updateProfile(payload).then(() => undefined),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.me });
      void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });
}

export function useAvatarUpload() {
  const queryClient = useQueryClient();
  return useMutation<{ avatarUrl: string }, ApiError, File>({
    mutationFn: (file) => profileService.uploadAvatar(file),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });
}

export function useCoverUpload() {
  const queryClient = useQueryClient();
  return useMutation<{ coverPhotoUrl: string }, ApiError, File>({
    mutationFn: (file) => profileService.uploadCover(file),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });
}

export function useMySkills() {
  const queryClient = useQueryClient();
  const query = useQuery<UserSkill[], ApiError>({
    queryKey: QUERY_KEYS.profile.mySkills,
    queryFn: () => profileService.getMySkills(),
  });

  const addSkill = useMutation<
    UserSkill,
    ApiError,
    { skillId: number; proficiencyLevel: string; yearsExperience: number }
  >({
    mutationFn: profileService.addSkill,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.mySkills }),
  });

  // The skill leaves the list at once; a failed request puts it back (the caller shows the reason).
  const removeSkill = useOptimisticMutation<number, void, UserSkill[]>({
    mutationFn: (skillId) => profileService.removeSkill(skillId),
    queryKey: QUERY_KEYS.profile.mySkills,
    apply: (old, skillId) => old?.filter((skill) => skill.skillId !== skillId),
    invalidate: [['profile']],
    errorMessage: false,
  });

  return { list: query, addSkill, removeSkill };
}

export function useSkillsCatalog() {
  return useQuery<SkillCatalogItem[], ApiError>({
    queryKey: QUERY_KEYS.profile.skillsCatalog,
    queryFn: () => profileService.getSkillsCatalog(),
  });
}

export function useCountries() {
  return useQuery<Country[], ApiError>({
    queryKey: QUERY_KEYS.profile.countries,
    queryFn: () => profileService.getCountries(),
  });
}

export function usePublicProfile(userId: number, enabled = true) {
  const meQuery = useQuery<MeProfile, ApiError>({
    queryKey: QUERY_KEYS.profile.me,
    queryFn: () => profileService.getMe(),
    enabled,
  });

  const publicProfile = useQuery<PublicProfile, ApiError>({
    queryKey: QUERY_KEYS.profile.public(userId),
    queryFn: () => profileService.getPublicProfile(userId),
    enabled: enabled && userId > 0,
    retry: false,
  });

  const isOwnProfile = meQuery.data?.userId === userId;

  // Refresh once when the page turns out to be the viewer's own profile. Depend on the stable
  // `refetch`, never on the query result object: that changes after every fetch and looped.
  const { refetch } = publicProfile;
  useEffect(() => {
    if (isOwnProfile) {
      void refetch();
    }
  }, [isOwnProfile, refetch]);

  return { profile: publicProfile.data, ...publicProfile, isOwnProfile };
}

/**
 * Follow / unfollow with an optimistic profile patch (flag and follower count flip at once and
 * are restored if the request fails).
 */
export function useFollow(userId: number) {
  const key = QUERY_KEYS.profile.public(userId);
  const patch =
    (isFollowing: boolean) =>
    (old: PublicProfile | undefined): PublicProfile | undefined =>
      old
        ? {
            ...old,
            isFollowing,
            followersCount: Math.max(0, old.followersCount + (isFollowing ? 1 : -1)),
          }
        : old;

  const follow = useOptimisticMutation<void, unknown, PublicProfile>({
    mutationFn: () => profileService.followUser(userId),
    queryKey: key,
    apply: patch(true),
    errorMessage: false,
  });

  const unfollow = useOptimisticMutation<void, unknown, PublicProfile>({
    mutationFn: () => profileService.unfollowUser(userId),
    queryKey: key,
    apply: patch(false),
    errorMessage: false,
  });

  return { follow, unfollow };
}
