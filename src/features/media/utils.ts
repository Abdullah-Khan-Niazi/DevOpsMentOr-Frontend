import type { MediaFileDto, MediaListingEntry, MediaUnsyncedObjectDto } from './types';

/** Kind of a stored object, from its MIME type or key extension. */
export type MediaKind = 'deck' | 'video' | 'image' | 'other';

export function kindOf(key: string, mimeType: string | null): MediaKind {
  const ext = key.slice(key.lastIndexOf('.') + 1).toLowerCase();
  if (mimeType === 'application/pdf' || ext === 'pdf') return 'deck';
  if (mimeType === 'video/mp4' || mimeType === 'video/webm' || ext === 'mp4' || ext === 'webm') {
    return 'video';
  }
  if (mimeType?.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'svg'].includes(ext)) {
    return 'image';
  }
  return 'other';
}

export const KIND_LABEL: Record<MediaKind, string> = {
  deck: 'PDF',
  video: 'Video',
  image: 'Image',
  other: 'File',
};

export function formatBytes(bytes: number | null): string {
  if (bytes === null || bytes === undefined) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

/** Last segment of an object key. */
export function fileNameFromKey(key: string): string {
  return key.slice(key.lastIndexOf('/') + 1);
}

/** Folder prefix with a trailing slash ("" stays the bucket root). */
export function normalizePrefix(prefix: string): string {
  if (prefix === '') return '';
  return prefix.endsWith('/') ? prefix : `${prefix}/`;
}

/** Joins a folder prefix and a file or folder name into an object key. */
export function joinKey(prefix: string, name: string): string {
  return `${normalizePrefix(prefix)}${name}`;
}

/** Breadcrumb trail for a prefix: root plus one entry per folder level. */
export function breadcrumbs(prefix: string): Array<{ label: string; prefix: string }> {
  const trail = [{ label: 'Bucket', prefix: '' }];
  const parts = normalizePrefix(prefix).split('/').filter(Boolean);
  parts.forEach((part, index) => {
    trail.push({ label: part, prefix: `${parts.slice(0, index + 1).join('/')}/` });
  });
  return trail;
}

/**
 * Folder entry from the listing as a full prefix. The backend returns full
 * prefixes; a bare name is resolved against the current folder.
 */
export function folderPrefixOf(folder: string, currentPrefix: string): string {
  const current = normalizePrefix(currentPrefix);
  return normalizePrefix(folder.startsWith(current) ? folder : `${current}${folder}`);
}

export function folderNameOf(folder: string, currentPrefix: string): string {
  const full = folderPrefixOf(folder, currentPrefix);
  const parts = full.split('/').filter(Boolean);
  return parts[parts.length - 1] ?? full;
}

export function isSyncedEntry(entry: MediaListingEntry): entry is MediaFileDto {
  return entry.fileId !== null;
}

export function isUnsyncedEntry(entry: MediaListingEntry): entry is MediaUnsyncedObjectDto {
  return entry.fileId === null;
}

/** Folder name segment: letters, digits, space and `_ . ( ) -`, no slashes. */
const SEGMENT_PATTERN = /^[A-Za-z0-9 _.()-]+$/;

export function validateFolderName(name: string): string | null {
  const trimmed = name.trim();
  if (trimmed.length === 0) return 'Enter a folder name.';
  if (trimmed.length > 100) return 'Use at most 100 characters.';
  if (trimmed === '.' || trimmed === '..' || !SEGMENT_PATTERN.test(trimmed)) {
    return 'Use letters, numbers, spaces and _ . ( ) - only.';
  }
  return null;
}

/** Whether a stored video value is an R2 key (not an http(s) URL). */
export function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

/** Whether a deck/video is pasted as a plain URL or stored as an R2 key. */
export function isMediaKeyValue(value: string): boolean {
  return value.trim().length > 0 && !isHttpUrl(value);
}
