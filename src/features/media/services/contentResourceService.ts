import { apiClient } from '@/shared/services';
import type {
  AttachContentResourceInput,
  ContentOwnerType,
  ContentResourceDto,
  UpdateContentResourceInput,
} from '../types';

/** Route segment per owner type (`/admin/curriculum/:ownerType/:ownerId/resources`). */
const OWNER_SEGMENT: Record<ContentOwnerType, string> = {
  course: 'courses',
  module: 'modules',
  lab: 'labs',
};

const BASE = '/admin/curriculum';

/** Course, module and lab resources (decks, videos, attachments). */
export const contentResourceService = {
  async list(ownerType: ContentOwnerType, ownerId: number): Promise<ContentResourceDto[]> {
    const { data } = await apiClient.get<{ data: ContentResourceDto[] }>(
      `${BASE}/${OWNER_SEGMENT[ownerType]}/${ownerId}/resources`,
    );
    return data.data;
  },

  async attach(
    ownerType: ContentOwnerType,
    ownerId: number,
    input: AttachContentResourceInput,
  ): Promise<ContentResourceDto> {
    const { data } = await apiClient.post<{ data: ContentResourceDto }>(
      `${BASE}/${OWNER_SEGMENT[ownerType]}/${ownerId}/resources`,
      input,
    );
    return data.data;
  },

  async update(resourceId: number, input: UpdateContentResourceInput): Promise<ContentResourceDto> {
    const { data } = await apiClient.patch<{ data: ContentResourceDto }>(
      `${BASE}/resources/${resourceId}`,
      input,
    );
    return data.data;
  },

  async remove(resourceId: number): Promise<void> {
    await apiClient.delete(`${BASE}/resources/${resourceId}`);
  },
};
