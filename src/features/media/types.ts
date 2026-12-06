/** Admin R2 media library and content resource DTOs (mirrors the backend envelopes). */

export type MediaUsageOwnerType = 'course' | 'module' | 'lab' | 'lesson';
export type MediaRole = 'deck' | 'video' | 'attachment';

export interface MediaUsageDto {
  ownerType: MediaUsageOwnerType;
  ownerId: number;
  ownerTitle: string | null;
  role: MediaRole;
}

export interface MediaFileDto {
  fileId: number;
  key: string;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number | null;
  updatedAt: string;
  usageCount: number;
}

/** An R2 object that has no `files` row yet (run "Sync from R2" to register it). */
export interface MediaUnsyncedObjectDto {
  fileId: null;
  key: string;
  fileName: string;
  mimeType: null;
  sizeBytes: number;
  updatedAt: string | null;
  usageCount: 0;
}

export type MediaListingEntry = MediaFileDto | MediaUnsyncedObjectDto;

export interface MediaFolderListingDto {
  prefix: string;
  folders: string[];
  files: MediaListingEntry[];
}

export interface MediaListResultDto {
  items: MediaFileDto[];
  page: number;
  pageSize: number;
  total: number;
}

export interface MediaSyncResultDto {
  prefix: string;
  scanned: number;
  created: number;
  updated: number;
  removed: number;
  missingInUse: number;
  skipped: number;
}

export type MediaUploadInitDto =
  | { mode: 'single'; url: string; headers: Record<string, string> }
  | {
      mode: 'multipart';
      uploadId: string;
      partSize: number;
      parts: { partNumber: number; url: string }[];
    };

export interface MediaUploadCompleteInput {
  key: string;
  uploadId?: string;
  parts?: { partNumber: number; etag: string }[];
  replaceFileId?: number;
}

export interface MediaUrlDto {
  url: string;
  expiresAt: string;
}

/* ── Content resources (curriculum owners) ─────────────────────────────── */

export type ContentOwnerType = 'course' | 'module' | 'lab';
export type ContentResourceRole = MediaRole;

export interface ContentResourceFileDto {
  fileId: number;
  key: string | null;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number | null;
}

export interface ContentResourceDto {
  resourceId: number;
  role: ContentResourceRole;
  title: string;
  sortOrder: number;
  file: ContentResourceFileDto;
}

export interface AttachContentResourceInput {
  fileId: number;
  role: ContentResourceRole;
  title?: string;
  sortOrder?: number;
}

export interface UpdateContentResourceInput {
  title?: string;
  sortOrder?: number;
}
