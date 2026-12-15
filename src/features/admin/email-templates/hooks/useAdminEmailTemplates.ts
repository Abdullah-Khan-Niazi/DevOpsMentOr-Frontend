import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useDebounce } from '@/shared/hooks';
import { QUERY_KEYS } from '@/shared/constants';
import { adminEmailTemplateService } from '../services';
import type { EmailTemplateDraft } from '../types';

export function useAdminEmailTemplates() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: QUERY_KEYS.adminEmailTemplates.list,
    queryFn: () => adminEmailTemplateService.listTemplates(),
    retry: false,
  });

  const update = useMutation({
    mutationFn: ({
      templateId,
      payload,
    }: {
      templateId: number;
      payload: Parameters<typeof adminEmailTemplateService.updateTemplate>[1];
    }) => adminEmailTemplateService.updateTemplate(templateId, payload),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminEmailTemplates.list }),
  });

  const testSend = useMutation({
    mutationFn: (templateId: number) => adminEmailTemplateService.testSend(templateId),
  });

  return { query, update, testSend };
}

/**
 * Live preview: the server renders the unsaved draft through the same renderer that sends the mail,
 * so what the admin sees is what recipients get. Typing is debounced; the previous render stays on
 * screen until the next one arrives, so the preview never flashes.
 */
export function useEmailTemplatePreview(templateId: number | null, draft: EmailTemplateDraft) {
  const debounced = useDebounce(draft, 350);
  return useQuery({
    queryKey: ['admin-email-template-preview', templateId, debounced],
    queryFn: () => adminEmailTemplateService.previewTemplate(templateId as number, debounced),
    enabled: templateId !== null,
    placeholderData: keepPreviousData,
    retry: false,
    staleTime: 0,
  });
}
