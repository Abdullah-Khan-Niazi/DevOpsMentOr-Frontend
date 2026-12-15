import { apiClient } from '@/shared/services';
import type {
  AdminAnnouncementDto,
  AdminAnnouncementPage,
  CreateAnnouncementPayload,
  UpdateAnnouncementPayload,
} from '../types';

function unwrap<T>(envelope: { data: T }): T {
  return envelope.data;
}

/** F8 §07 admin announcement endpoints (OPS-21..23, SCR-F8-09). */
export const adminAnnouncementService = {
  /** Admin list, one page: drafts + published + expired announcements, newest first. */
  async listAnnouncements(page = 1, pageSize = 20): Promise<AdminAnnouncementPage> {
    const { data } = await apiClient.get<{ data: AdminAnnouncementPage }>('/admin/announcements', {
      params: { page, pageSize },
    });
    return unwrap(data);
  },

  /** OPS-21: create an announcement (draft). */
  async createAnnouncement(payload: CreateAnnouncementPayload): Promise<AdminAnnouncementDto> {
    const { data } = await apiClient.post<{ data: AdminAnnouncementDto }>(
      '/admin/announcements',
      payload,
    );
    return unwrap(data);
  },

  /** OPS-22: update an announcement. */
  async updateAnnouncement(
    announcementId: number,
    payload: UpdateAnnouncementPayload,
  ): Promise<AdminAnnouncementDto> {
    const { data } = await apiClient.patch<{ data: AdminAnnouncementDto }>(
      `/admin/announcements/${announcementId}`,
      payload,
    );
    return unwrap(data);
  },

  /** OPS-23: publish an announcement. */
  async publishAnnouncement(
    announcementId: number,
    sendEmail = false,
  ): Promise<AdminAnnouncementDto & { emailRecipients: number | null }> {
    const { data } = await apiClient.patch<{
      data: AdminAnnouncementDto & { emailRecipients: number | null };
    }>(`/admin/announcements/${announcementId}/publish`, { sendEmail });
    return unwrap(data);
  },

  /** Pull a published announcement back to draft. */
  async unpublishAnnouncement(announcementId: number): Promise<AdminAnnouncementDto> {
    const { data } = await apiClient.patch<{ data: AdminAnnouncementDto }>(
      `/admin/announcements/${announcementId}/unpublish`,
    );
    return unwrap(data);
  },

  /** Delete an announcement for good. */
  async deleteAnnouncement(announcementId: number): Promise<void> {
    await apiClient.delete(`/admin/announcements/${announcementId}`);
  },
};

export default adminAnnouncementService;
