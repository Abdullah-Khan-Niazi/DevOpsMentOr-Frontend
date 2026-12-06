import type { MediaFileDto, MediaUploadInitDto } from '../types';
import { mediaService } from './mediaService';

// Browser to R2 uploads. The file bytes go straight to the presigned URLs returned by
// `POST /admin/media/uploads`; only the init and complete calls touch the API.
// PUTs use a bare XMLHttpRequest: no cookies (withCredentials stays false) and no
// Authorization header, so nothing from the app session reaches R2.

const MB = 1024 * 1024;
const GB = 1024 * MB;

/** Parallel part uploads for multipart objects. */
export const PART_CONCURRENCY = 3;

/** Object key allowlist, mirrors the backend validator. */
const KEY_PATTERN = /^[A-Za-z0-9 _.()/-]+$/;
const KEY_MAX_LENGTH = 512;

export interface UploadRule {
  contentType: string;
  extensions: readonly string[];
  maxBytes: number;
  label: string;
}

/** Same allowlist and size limits as the backend (`media.validator`). */
export const UPLOAD_RULES: readonly UploadRule[] = [
  {
    contentType: 'application/pdf',
    extensions: ['pdf'],
    maxBytes: 200 * MB,
    label: 'PDF up to 200 MB',
  },
  { contentType: 'video/mp4', extensions: ['mp4'], maxBytes: 2 * GB, label: 'MP4 up to 2 GB' },
  { contentType: 'video/webm', extensions: ['webm'], maxBytes: 2 * GB, label: 'WebM up to 2 GB' },
  { contentType: 'image/png', extensions: ['png'], maxBytes: 10 * MB, label: 'PNG up to 10 MB' },
  {
    contentType: 'image/jpeg',
    extensions: ['jpg', 'jpeg'],
    maxBytes: 10 * MB,
    label: 'JPEG up to 10 MB',
  },
  { contentType: 'image/webp', extensions: ['webp'], maxBytes: 10 * MB, label: 'WebP up to 10 MB' },
  {
    contentType: 'image/svg+xml',
    extensions: ['svg'],
    maxBytes: 10 * MB,
    label: 'SVG up to 10 MB',
  },
];

export const UPLOAD_ACCEPT = UPLOAD_RULES.flatMap((rule) => [
  rule.contentType,
  ...rule.extensions.map((ext) => `.${ext}`),
]).join(',');

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot < 0 ? '' : name.slice(dot + 1).toLowerCase();
}

/** Upload rule for a file (by extension, falling back to the browser MIME type). */
export function resolveUploadRule(file: Pick<File, 'name' | 'type'>): UploadRule | null {
  const ext = extensionOf(file.name);
  const byExtension = UPLOAD_RULES.find((rule) => rule.extensions.includes(ext));
  if (byExtension) return byExtension;
  return UPLOAD_RULES.find((rule) => rule.contentType === file.type) ?? null;
}

/** Client-side check; returns the rule to upload with, or a user-facing error. */
export function validateUploadFile(
  file: Pick<File, 'name' | 'type' | 'size'>,
): { rule: UploadRule; error: null } | { rule: null; error: string } {
  const rule = resolveUploadRule(file);
  if (!rule) {
    return {
      rule: null,
      error: 'Only PDF, MP4, WebM, PNG, JPEG, WebP and SVG files can be uploaded.',
    };
  }
  if (file.size <= 0) return { rule: null, error: 'The file is empty.' };
  if (file.size > rule.maxBytes) return { rule: null, error: `Too large. Limit: ${rule.label}.` };
  return { rule, error: null };
}

/** Whether `key` passes the backend key rules (characters, no "..", length). */
export function isValidMediaKey(key: string): boolean {
  return (
    key.length > 0 &&
    key.length <= KEY_MAX_LENGTH &&
    KEY_PATTERN.test(key) &&
    !key.includes('..') &&
    !key.startsWith('/') &&
    !key.endsWith('/')
  );
}

export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadError';
  }
}

export class UploadCanceledError extends Error {
  constructor() {
    super('Upload canceled.');
    this.name = 'UploadCanceledError';
  }
}

export function isUploadCanceled(error: unknown): boolean {
  return error instanceof UploadCanceledError;
}

export interface UploadProgressHandler {
  /** Bytes sent so far and the total, for one PUT. */
  (loaded: number, total: number): void;
}

interface PutOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  onProgress?: UploadProgressHandler;
}

/** PUTs one body to a presigned URL; resolves with the ETag header (multipart parts). */
function putObject(url: string, body: Blob, options: PutOptions): Promise<{ etag: string | null }> {
  return new Promise((resolve, reject) => {
    const { signal } = options;
    if (signal?.aborted) {
      reject(new UploadCanceledError());
      return;
    }

    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url, true);
    // Explicit: the request must never carry app cookies or an Authorization header.
    xhr.withCredentials = false;
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      xhr.setRequestHeader(name, value);
    }

    const onAbort = () => xhr.abort();
    const detach = () => signal?.removeEventListener('abort', onAbort);
    signal?.addEventListener('abort', onAbort, { once: true });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) options.onProgress?.(event.loaded, event.total);
    };
    xhr.onload = () => {
      detach();
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve({ etag: xhr.getResponseHeader('ETag') });
      } else {
        reject(new UploadError(`Storage rejected the upload (HTTP ${xhr.status}).`));
      }
    };
    xhr.onerror = () => {
      detach();
      reject(new UploadError('Network error while uploading. Check your connection and retry.'));
    };
    xhr.onabort = () => {
      detach();
      reject(new UploadCanceledError());
    };

    xhr.send(body);
  });
}

async function uploadParts(
  file: File,
  init: Extract<MediaUploadInitDto, { mode: 'multipart' }>,
  signal: AbortSignal | undefined,
  onProgress: UploadProgressHandler | undefined,
): Promise<{ partNumber: number; etag: string }[]> {
  const { parts, partSize } = init;
  const loaded = new Array<number>(parts.length).fill(0);
  const results = new Array<{ partNumber: number; etag: string }>(parts.length);
  const reportTotal = () => {
    const sent = loaded.reduce((sum, value) => sum + value, 0);
    onProgress?.(sent, file.size);
  };

  // A failed part stops the others; the caller still gets the first error.
  const inner = new AbortController();
  const onOuterAbort = () => inner.abort();
  signal?.addEventListener('abort', onOuterAbort, { once: true });

  let next = 0;
  const worker = async () => {
    while (next < parts.length && !inner.signal.aborted) {
      const index = next;
      next += 1;
      const part = parts[index];
      const start = index * partSize;
      const body = file.slice(start, Math.min(start + partSize, file.size));
      try {
        const { etag } = await putObject(part.url, body, {
          signal: inner.signal,
          onProgress: (sent) => {
            loaded[index] = sent;
            reportTotal();
          },
        });
        if (!etag) {
          throw new UploadError(
            'Storage did not return an ETag for a part. Check the R2 CORS ExposeHeaders setting.',
          );
        }
        loaded[index] = body.size;
        reportTotal();
        results[index] = { partNumber: part.partNumber, etag };
      } catch (error) {
        inner.abort();
        throw error;
      }
    }
  };

  try {
    const workers = Array.from({ length: Math.min(PART_CONCURRENCY, parts.length) }, () =>
      worker(),
    );
    await Promise.all(workers);
  } finally {
    signal?.removeEventListener('abort', onOuterAbort);
  }
  if (signal?.aborted) throw new UploadCanceledError();
  return results;
}

export interface UploadFileOptions {
  /** Target object key (folder prefix plus file name). */
  key: string;
  file: File;
  /** Overwrite an existing file in place, keeping its `fileId`. */
  replaceFileId?: number;
  signal?: AbortSignal;
  /** Fraction 0..1 of the bytes sent. */
  onProgress?: (fraction: number) => void;
}

/**
 * Uploads one file to R2 and registers it. Single PUT up to the backend's
 * single-mode limit, otherwise multipart. Rejects with `UploadCanceledError`
 * when `signal` aborts.
 */
export async function uploadMediaFile(options: UploadFileOptions): Promise<MediaFileDto> {
  const { key, file, replaceFileId, signal, onProgress } = options;
  const validation = validateUploadFile(file);
  if (validation.rule === null) throw new UploadError(validation.error);
  if (!isValidMediaKey(key)) {
    throw new UploadError('The file name has characters that cannot be stored. Rename the file.');
  }
  if (signal?.aborted) throw new UploadCanceledError();

  const report = (sent: number, total: number) => {
    if (total > 0) onProgress?.(Math.min(1, sent / total));
  };

  const init = await mediaService.initUpload({
    key,
    contentType: validation.rule.contentType,
    sizeBytes: file.size,
  });
  if (signal?.aborted) throw new UploadCanceledError();

  if (init.mode === 'single') {
    await putObject(init.url, file, { headers: init.headers, signal, onProgress: report });
    return mediaService.completeUpload({ key, replaceFileId });
  }

  const parts = await uploadParts(file, init, signal, report);
  return mediaService.completeUpload({
    key,
    uploadId: init.uploadId,
    parts,
    replaceFileId,
  });
}
