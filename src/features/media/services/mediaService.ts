import { apiClient } from '@/shared/services';
import type {
  MediaFileDto,
  MediaFolderListingDto,
  MediaListResultDto,
  MediaSyncResultDto,
  MediaUploadCompleteInput,
  MediaUploadInitDto,
  MediaUrlDto,
  MediaUsageDto,
} from '../types';

const BASE = '/admin/media';

export interface MediaSearchParams {
  q: string;
  prefix?: string;
  page: number;
  pageSize: number;
}

/** Admin media library API (`/admin/media`, contract 6.1). */
export const mediaService = {
  /** One folder level: sub-folders plus files (synced rows and unsynced R2 objects). */
  async listFolder(prefix: string): Promise<MediaFolderListingDto> {
    const { data } = await apiClient.get<{ data: MediaFolderListingDto }>(`${BASE}/folders`, {
      params: { prefix },
    });
    return data.data;
  },

  /** Flat, paginated search over synced rows. */
  async search(params: MediaSearchParams): Promise<MediaListResultDto> {
    const { data } = await apiClient.get<{ data: MediaListResultDto }>(BASE, {
      params: {
        q: params.q || undefined,
        prefix: params.prefix || undefined,
        page: params.page,
        pageSize: params.pageSize,
      },
    });
    return data.data;
  },

  /** Registers R2 objects under `prefix` ("" = whole bucket) as `files` rows. */
  async sync(prefix: string): Promise<MediaSyncResultDto> {
    const { data } = await apiClient.post<{ data: MediaSyncResultDto }>(`${BASE}/sync`, {
      prefix,
    });
    return data.data;
  },

  async usage(fileId: number): Promise<MediaUsageDto[]> {
    const { data } = await apiClient.get<{ data: MediaUsageDto[] }>(`${BASE}/${fileId}/usage`);
    return data.data;
  },

  async previewUrl(fileId: number): Promise<MediaUrlDto> {
    const { data } = await apiClient.get<{ data: MediaUrlDto }>(`${BASE}/${fileId}/url`);
    return data.data;
  },

  /** Moves/renames the object (copy + delete in R2) and updates the row. */
  async rename(fileId: number, key: string): Promise<MediaFileDto> {
    const { data } = await apiClient.patch<{ data: MediaFileDto }>(`${BASE}/${fileId}`, { key });
    return data.data;
  },

  /** Without `force`, a file in use is refused with 409 MEDIA_IN_USE and its usages. */
  async remove(fileId: number, force: boolean): Promise<void> {
    await apiClient.delete(`${BASE}/${fileId}`, { params: force ? { force: true } : undefined });
  },

  async initUpload(input: { key: string; contentType: string; sizeBytes: number }) {
    const { data } = await apiClient.post<{ data: MediaUploadInitDto }>(`${BASE}/uploads`, input);
    return data.data;
  },

  async completeUpload(input: MediaUploadCompleteInput): Promise<MediaFileDto> {
    const { data } = await apiClient.post<{ data: MediaFileDto }>(
      `${BASE}/uploads/complete`,
      input,
    );
    return data.data;
  },
};
