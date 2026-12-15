import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { useOptimisticMutation } from '@/shared/hooks';
import { adminModerationService, type ModerationScopeKind } from '../services';
import type { AdminCommentListDto, AdminReportListDto, AdminReviewListDto } from '../types';

export function useAdminReviews(status: 'pending' | 'approved' | 'all', page = 1) {
  const key = QUERY_KEYS.adminModeration.reviews(status, page);
  const query = useQuery({
    queryKey: key,
    queryFn: () => adminModerationService.listReviews(status, page),
    placeholderData: keepPreviousData,
    retry: false,
  });

  // The row leaves the pending list (or flips to approved) at once; failure restores it.
  const approve = useOptimisticMutation<number, unknown, AdminReviewListDto>({
    mutationFn: (reviewId) => adminModerationService.approveReview(reviewId),
    queryKey: key,
    apply: (old, reviewId) =>
      old &&
      (status === 'pending'
        ? {
            ...old,
            data: old.data.filter((r) => r.reviewId !== reviewId),
            total: Math.max(0, old.total - 1),
          }
        : {
            ...old,
            data: old.data.map((r) => (r.reviewId === reviewId ? { ...r, isApproved: true } : r)),
          }),
    invalidate: [QUERY_KEYS.adminModeration.reviewsPrefix],
    errorMessage: 'Could not approve the review. Try again.',
  });

  const remove = useOptimisticMutation<number, unknown, AdminReviewListDto>({
    mutationFn: (reviewId) => adminModerationService.deleteReview(reviewId),
    queryKey: key,
    apply: (old, reviewId) =>
      old && {
        ...old,
        data: old.data.filter((r) => r.reviewId !== reviewId),
        total: Math.max(0, old.total - 1),
      },
    invalidate: [QUERY_KEYS.adminModeration.reviewsPrefix],
    errorMessage: false,
  });

  return { query, approve, remove };
}

export function useAdminComments(page = 1) {
  const key = QUERY_KEYS.adminModeration.comments(page);
  const query = useQuery({
    queryKey: key,
    queryFn: () => adminModerationService.listComments(page),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const flip =
    (flag: 'isPinned' | 'isHidden') => (old: AdminCommentListDto | undefined, id: number) =>
      old && {
        ...old,
        data: old.data.map((c) => (c.commentId === id ? { ...c, [flag]: !c[flag] } : c)),
      };

  const pin = useOptimisticMutation<number, unknown, AdminCommentListDto>({
    mutationFn: (commentId) => adminModerationService.pinComment(commentId),
    queryKey: key,
    apply: flip('isPinned'),
    invalidate: [QUERY_KEYS.adminModeration.commentsPrefix],
    errorMessage: 'Could not pin the comment. Try again.',
  });

  const hide = useOptimisticMutation<number, unknown, AdminCommentListDto>({
    mutationFn: (commentId) => adminModerationService.hideComment(commentId),
    queryKey: key,
    apply: flip('isHidden'),
    invalidate: [QUERY_KEYS.adminModeration.commentsPrefix],
    errorMessage: 'Could not hide the comment. Try again.',
  });

  return { query, pin, hide };
}

export interface ResolveVars {
  reportId: number;
  /** Also hide the reported comment or delete the reported review. */
  removeContent: boolean;
}

export function useAdminReports(
  status: 'pending' | 'reviewing' | 'resolved' | 'dismissed',
  page = 1,
  scope: ModerationScopeKind = 'platform',
) {
  const key = QUERY_KEYS.adminModeration.reports(status, page, scope);
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: key,
    queryFn: () => adminModerationService.listReports(status, page, scope),
    placeholderData: keepPreviousData,
    retry: false,
  });

  // Resolved / dismissed reports leave the open queues at once; failure puts them back.
  const leaveQueue =
    (next: 'resolved' | 'dismissed') =>
    (old: AdminReportListDto | undefined, vars: number | ResolveVars) => {
      const reportId = typeof vars === 'number' ? vars : vars.reportId;
      return (
        old &&
        (status === 'pending' || status === 'reviewing'
          ? {
              ...old,
              data: old.data.filter((r) => r.reportId !== reportId),
              total: Math.max(0, old.total - 1),
            }
          : {
              ...old,
              data: old.data.map((r) => (r.reportId === reportId ? { ...r, status: next } : r)),
            })
      );
    };

  const resolve = useOptimisticMutation<ResolveVars, unknown, AdminReportListDto>({
    mutationFn: ({ reportId, removeContent }) =>
      adminModerationService.resolveReport(reportId, removeContent, scope),
    queryKey: key,
    apply: leaveQueue('resolved'),
    invalidate: [QUERY_KEYS.adminModeration.reportsPrefix],
    errorMessage: false,
  });

  const dismiss = useOptimisticMutation<number, unknown, AdminReportListDto>({
    mutationFn: (reportId) => adminModerationService.dismissReport(reportId, scope),
    queryKey: key,
    apply: leaveQueue('dismissed'),
    invalidate: [QUERY_KEYS.adminModeration.reportsPrefix],
    errorMessage: false,
  });

  const startReview = useMutation({
    mutationFn: (reportId: number) => adminModerationService.startReview(reportId, scope),
    onSuccess: () =>
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminModeration.reportsPrefix }),
  });

  return { query, resolve, dismiss, startReview };
}
