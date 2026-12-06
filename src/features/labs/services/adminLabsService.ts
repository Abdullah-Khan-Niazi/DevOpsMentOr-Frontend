import { apiClient, LONG_REQUEST_TIMEOUT_MS } from '@/shared/services';
import type {
  AdminLabDetailDto,
  AdminLabDto,
  AdminLabExportDto,
  AdminLabSaveDto,
  AdminTrackDetailDto,
  AdminTrackDto,
  CreateAdminLabPayload,
  CreateTrackPayload,
  LabImageDto,
  LabImageSyncResultDto,
  TestRunPayload,
  TestRunResultDto,
  UpdateAdminLabPayload,
  UpdateTrackPayload,
  ValidateLabSpecResultDto,
} from '../types/admin';
import type { LabSpecV3 } from '../types/labSpec';

function unwrap<T>(envelope: { data: T }): T {
  return envelope.data;
}

const LABS_BASE = '/admin/labs';
const TRACKS_BASE = '/admin/tracks';

/** Staff lab library, lab images and track API. */
export const adminLabsService = {
  /* ── Labs ────────────────────────────────────────────────────────── */

  async list(): Promise<AdminLabDto[]> {
    const { data } = await apiClient.get<{ data: { labs: AdminLabDto[] } }>(LABS_BASE);
    return unwrap(data).labs;
  },

  async get(labId: number): Promise<AdminLabDetailDto> {
    const { data } = await apiClient.get<{ data: { lab: AdminLabDetailDto } }>(
      `${LABS_BASE}/${labId}`,
    );
    return unwrap(data).lab;
  },

  async create(payload: CreateAdminLabPayload): Promise<AdminLabDetailDto> {
    const { data } = await apiClient.post<{ data: { lab: AdminLabDetailDto } }>(LABS_BASE, payload);
    return unwrap(data).lab;
  },

  /**
   * Partial update (details, image, sizing, walkthrough and spec in one request). With live
   * instances the server answers 409 `LAB_IN_USE` (`errors[0].liveInstances`) unless `confirm`.
   */
  async update(
    labId: number,
    payload: UpdateAdminLabPayload,
    confirm = false,
  ): Promise<AdminLabSaveDto> {
    const { data } = await apiClient.patch<{ data: AdminLabSaveDto }>(
      `${LABS_BASE}/${labId}`,
      payload,
      { params: confirm ? { confirm: 1 } : undefined },
    );
    return unwrap(data);
  },

  /** Live editor validation; the server never answers 422 for this call. */
  async validateSpec(spec: LabSpecV3, signal?: AbortSignal): Promise<ValidateLabSpecResultDto> {
    const { data } = await apiClient.post<{ data: ValidateLabSpecResultDto }>(
      `${LABS_BASE}/spec/validate`,
      { spec },
      { signal },
    );
    return unwrap(data);
  },

  /** Activating needs a ready lab (409 `LAB_NOT_READY`). */
  async setActive(labId: number, isActive: boolean): Promise<void> {
    await apiClient.patch(`${LABS_BASE}/${labId}/publish`, { isActive });
  },

  async delete(labId: number): Promise<void> {
    await apiClient.delete(`${LABS_BASE}/${labId}`);
  },

  async duplicate(labId: number): Promise<AdminLabDetailDto> {
    const { data } = await apiClient.post<{ data: { lab: AdminLabDetailDto } }>(
      `${LABS_BASE}/${labId}/duplicate`,
    );
    return unwrap(data).lab;
  },

  async exportLab(labId: number): Promise<AdminLabExportDto> {
    const { data } = await apiClient.get<{ data: AdminLabExportDto }>(
      `${LABS_BASE}/${labId}/export`,
    );
    return unwrap(data);
  },

  /** Runs the saved spec up to one step in the admin's own environment; can take a while. */
  async testRun(labId: number, payload: TestRunPayload): Promise<TestRunResultDto> {
    const { data } = await apiClient.post<{ data: TestRunResultDto }>(
      `${LABS_BASE}/${labId}/test-run`,
      payload,
      { timeout: LONG_REQUEST_TIMEOUT_MS },
    );
    return unwrap(data);
  },

  /* ── Lab images ──────────────────────────────────────────────────── */

  async listImages(): Promise<LabImageDto[]> {
    const { data } = await apiClient.get<{ data: LabImageDto[] }>('/admin/lab-images');
    return unwrap(data);
  },

  /** Rescans the toolchain images; slow when many images are present. */
  async syncImages(): Promise<LabImageSyncResultDto> {
    const { data } = await apiClient.post<{ data: LabImageSyncResultDto }>(
      '/admin/lab-images/sync',
      undefined,
      { timeout: LONG_REQUEST_TIMEOUT_MS },
    );
    return unwrap(data);
  },

  /* ── Tracks ──────────────────────────────────────────────────────── */

  async listTracks(): Promise<AdminTrackDto[]> {
    const { data } = await apiClient.get<{ data: { tracks: AdminTrackDto[] } }>(TRACKS_BASE);
    return unwrap(data).tracks;
  },

  async getTrack(trackId: number): Promise<AdminTrackDetailDto> {
    const { data } = await apiClient.get<{ data: { track: AdminTrackDetailDto } }>(
      `${TRACKS_BASE}/${trackId}`,
    );
    return unwrap(data).track;
  },

  async createTrack(payload: CreateTrackPayload): Promise<AdminTrackDto> {
    const { data } = await apiClient.post<{ data: { track: AdminTrackDto } }>(TRACKS_BASE, payload);
    return unwrap(data).track;
  },

  async updateTrack(trackId: number, payload: UpdateTrackPayload): Promise<AdminTrackDto> {
    const { data } = await apiClient.patch<{ data: { track: AdminTrackDto } }>(
      `${TRACKS_BASE}/${trackId}`,
      payload,
    );
    return unwrap(data).track;
  },

  /** Appends the course to the end of the track. */
  async attachCourse(trackId: number, courseId: number, required = false): Promise<void> {
    await apiClient.post(`${TRACKS_BASE}/${trackId}/content`, { courseId, required });
  },

  async setCourseRequired(trackId: number, courseId: number, required: boolean): Promise<void> {
    await apiClient.patch(`${TRACKS_BASE}/${trackId}/content/${courseId}`, { required });
  },

  async detachCourse(trackId: number, courseId: number): Promise<void> {
    await apiClient.delete(`${TRACKS_BASE}/${trackId}/content/${courseId}`);
  },

  /** `courseIds` must be the exact full set of the track's courses. */
  async reorderCourses(trackId: number, courseIds: number[]): Promise<void> {
    await apiClient.patch(`${TRACKS_BASE}/${trackId}/content/reorder`, { courseIds });
  },
};
