import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { adminFileService } from '../services';

export const ADMIN_FILES_PAGE_SIZE = 20;

export function useAdminFiles(page = 1) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEYS.adminFiles.list(String(page)),
    queryFn: () => adminFileService.listFiles(page, ADMIN_FILES_PAGE_SIZE),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const upload = useMutation({
    mutationFn: ({ file, isPublic }: { file: File; isPublic: boolean }) =>
      adminFileService.uploadFile(file, isPublic),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminFiles.listPrefix }),
  });

  return { query, upload };
}
