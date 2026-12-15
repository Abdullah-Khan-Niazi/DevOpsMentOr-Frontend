import { apiClient } from '@/shared/services';
import type {
  AdminCommentListDto,
  AdminReviewDto,
  AdminReviewListDto,
  AdminReportDto,
  AdminReportListDto,
} from '../types';

/** Rows per page for every moderation queue (the API calls it `limit`). */
export const MODERATION_PAGE_SIZE = 20;

function unwrap<T>(envelope: { data: T }): T {
  return envelope.data;
}

/** Who is moderating: the platform queue, or the organization / classroom scope of org staff. */
export type ModerationScopeKind = 'platform' | 'org';

const reportsBase = (scope: ModerationScopeKind): string =>
  scope === 'org' ? '/org/moderation/reports' : '/admin/reports';

/** F8 §07 admin moderation endpoints (OPS-27..34, SCR-F8-11/12). */
export const adminModerationService = {
  /** OPS-27: all reviews, filtered by approval status. */
  async listReviews(
    status: 'pending' | 'approved' | 'all' = 'all',
    page = 1,
  ): Promise<AdminReviewListDto> {
    const { data } = await apiClient.get<{ data: AdminReviewListDto }>('/admin/reviews', {
      params: { status, page, limit: MODERATION_PAGE_SIZE },
    });
    return unwrap(data);
  },

  /** OPS-28: approve a review (recomputes target average rating). */
  async approveReview(reviewId: number): Promise<AdminReviewDto> {
    const { data } = await apiClient.patch<{ data: AdminReviewDto }>(
      `/admin/reviews/${reviewId}/approve`,
    );
    return unwrap(data);
  },

  /** OPS-29: delete a review. */
  async deleteReview(reviewId: number): Promise<void> {
    await apiClient.delete(`/admin/reviews/${reviewId}`);
  },

  /** Additive: list comments for moderation (browse surface for pin/hide). */
  async listComments(page = 1): Promise<AdminCommentListDto> {
    const { data } = await apiClient.get<{ data: AdminCommentListDto }>('/admin/comments', {
      params: { page, limit: MODERATION_PAGE_SIZE },
    });
    return unwrap(data);
  },

  /** OPS-30: pin/unpin a comment. */
  async pinComment(commentId: number): Promise<{ commentId: number; isPinned: boolean }> {
    const { data } = await apiClient.patch<{ data: { commentId: number; isPinned: boolean } }>(
      `/admin/comments/${commentId}/pin`,
    );
    return unwrap(data);
  },

  /** OPS-31: hide/unhide a comment. */
  async hideComment(commentId: number): Promise<{ commentId: number; isHidden: boolean }> {
    const { data } = await apiClient.patch<{ data: { commentId: number; isHidden: boolean } }>(
      `/admin/comments/${commentId}/hide`,
    );
    return unwrap(data);
  },

  /** OPS-32: report queue by status (backend enum has no `all`). */
  async listReports(
    status: 'pending' | 'reviewing' | 'resolved' | 'dismissed' = 'pending',
    page = 1,
    scope: ModerationScopeKind = 'platform',
  ): Promise<AdminReportListDto> {
    const { data } = await apiClient.get<{ data: AdminReportListDto }>(reportsBase(scope), {
      params: { status, page, limit: MODERATION_PAGE_SIZE },
    });
    return unwrap(data);
  },

  /** OPS-33: resolve a report. */
  async resolveReport(
    reportId: number,
    removeContent = false,
    scope: ModerationScopeKind = 'platform',
  ): Promise<AdminReportDto> {
    const { data } = await apiClient.patch<{ data: AdminReportDto }>(
      `${reportsBase(scope)}/${reportId}/resolve`,
      { removeContent },
    );
    return unwrap(data);
  },

  /** Claim a pending report (pending to reviewing). */
  async startReview(
    reportId: number,
    scope: ModerationScopeKind = 'platform',
  ): Promise<AdminReportDto> {
    const { data } = await apiClient.patch<{ data: AdminReportDto }>(
      `${reportsBase(scope)}/${reportId}/review`,
    );
    return unwrap(data);
  },

  /** OPS-34: dismiss a report. */
  async dismissReport(
    reportId: number,
    scope: ModerationScopeKind = 'platform',
  ): Promise<AdminReportDto> {
    const { data } = await apiClient.patch<{ data: AdminReportDto }>(
      `${reportsBase(scope)}/${reportId}/dismiss`,
    );
    return unwrap(data);
  },
};

export default adminModerationService;
