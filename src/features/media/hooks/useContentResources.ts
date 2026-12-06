import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { contentResourceService } from '../services/contentResourceService';
import type {
  AttachContentResourceInput,
  ContentOwnerType,
  UpdateContentResourceInput,
} from '../types';

export function useContentResources(ownerType: ContentOwnerType, ownerId: number, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.contentResources.owner(ownerType, ownerId),
    queryFn: () => contentResourceService.list(ownerType, ownerId),
    enabled: enabled && ownerId > 0,
    retry: false,
  });
}

/** Mutations for one owner; each one refreshes that owner's resource list. */
export function useContentResourceMutations(ownerType: ContentOwnerType, ownerId: number) {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: QUERY_KEYS.contentResources.owner(ownerType, ownerId),
    });

  const attach = useMutation({
    mutationFn: (input: AttachContentResourceInput) =>
      contentResourceService.attach(ownerType, ownerId, input),
    onSettled: () => void refresh(),
  });

  const update = useMutation({
    mutationFn: ({
      resourceId,
      input,
    }: {
      resourceId: number;
      input: UpdateContentResourceInput;
    }) => contentResourceService.update(resourceId, input),
    onSettled: () => void refresh(),
  });

  const remove = useMutation({
    mutationFn: (resourceId: number) => contentResourceService.remove(resourceId),
    onSettled: () => void refresh(),
  });

  return { attach, update, remove };
}
