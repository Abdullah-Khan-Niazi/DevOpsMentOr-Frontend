import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { mediaService, type MediaSearchParams } from '../services/mediaService';

/** Folder level listing (sub-folders and files under `prefix`). */
export function useMediaFolder(prefix: string, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.media.folder(prefix),
    queryFn: () => mediaService.listFolder(prefix),
    enabled,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/** Flat search over synced rows. */
export function useMediaSearch(params: MediaSearchParams, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.media.search(JSON.stringify(params)),
    queryFn: () => mediaService.search(params),
    enabled,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useMediaUsage(fileId: number, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.media.usage(fileId),
    queryFn: () => mediaService.usage(fileId),
    enabled: enabled && fileId > 0,
    retry: false,
  });
}

/** Presigned preview URL; short-lived, so never cached as fresh. */
export function useMediaPreviewUrl(fileId: number, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.media.previewUrl(fileId),
    queryFn: () => mediaService.previewUrl(fileId),
    enabled: enabled && fileId > 0,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

/** Invalidates every media view, and resource lists (a rename or delete changes them). */
export function useInvalidateMedia() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.media.all }),
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.contentResources.all }),
    ]);
}

/** Registers R2 objects under a prefix ("" = whole bucket). */
export function useSyncMedia() {
  const invalidate = useInvalidateMedia();
  return useMutation({
    mutationFn: (prefix: string) => mediaService.sync(prefix),
    onSettled: () => void invalidate(),
  });
}

export function useRenameMedia() {
  const invalidate = useInvalidateMedia();
  return useMutation({
    mutationFn: ({ fileId, key }: { fileId: number; key: string }) =>
      mediaService.rename(fileId, key),
    onSettled: () => void invalidate(),
  });
}

export function useDeleteMedia() {
  const invalidate = useInvalidateMedia();
  return useMutation({
    mutationFn: ({ fileId, force }: { fileId: number; force: boolean }) =>
      mediaService.remove(fileId, force),
    onSettled: () => void invalidate(),
  });
}
