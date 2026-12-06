import { useEffect, useRef, useState } from 'react';
import type { MediaFileDto } from '../types';
import { isUploadCanceled, uploadMediaFile } from '../services/upload';

export type UploadStatus = 'queued' | 'uploading' | 'done' | 'error' | 'canceled';

export interface UploadJob {
  id: string;
  file: File;
  key: string;
  replaceFileId?: number;
}

export interface UploadItem {
  id: string;
  name: string;
  key: string;
  status: UploadStatus;
  /** Fraction 0..1. */
  progress: number;
  error: string | null;
  file: MediaFileDto | null;
}

interface Pending {
  job: UploadJob;
  controller: AbortController;
}

/**
 * Sequential upload queue: one file at a time (multipart files already upload
 * their parts in parallel), with per-file progress and cancel. `onUploaded`
 * runs after each file is registered.
 */
export function useUploadQueue(onUploaded?: (file: MediaFileDto, job: UploadJob) => void) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const queueRef = useRef<Pending[]>([]);
  const runningRef = useRef<Pending | null>(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const onUploadedRef = useRef(onUploaded);

  useEffect(() => {
    onUploadedRef.current = onUploaded;
  }, [onUploaded]);

  useEffect(() => {
    mountedRef.current = true;
    const queue = queueRef;
    const running = runningRef;
    return () => {
      mountedRef.current = false;
      for (const pending of queue.current) pending.controller.abort();
      queue.current = [];
      running.current?.controller.abort();
    };
  }, []);

  // Plain functions on purpose: they only touch refs and the state setter, so they are
  // safe to recreate on each render and need no memoization.
  const patch = (id: string, change: Partial<UploadItem>) => {
    if (!mountedRef.current) return;
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...change } : item)));
  };

  const runNext = async (): Promise<void> => {
    if (busyRef.current) return;
    const next = queueRef.current.shift();
    if (!next) return;
    busyRef.current = true;
    runningRef.current = next;
    const { id } = next.job;
    patch(id, { status: 'uploading', progress: 0 });
    try {
      const file = await uploadMediaFile({
        key: next.job.key,
        file: next.job.file,
        replaceFileId: next.job.replaceFileId,
        signal: next.controller.signal,
        onProgress: (fraction) => patch(id, { progress: fraction }),
      });
      patch(id, { status: 'done', progress: 1, file });
      onUploadedRef.current?.(file, next.job);
    } catch (error) {
      if (isUploadCanceled(error)) {
        patch(id, { status: 'canceled' });
      } else {
        patch(id, {
          status: 'error',
          error: error instanceof Error ? error.message : 'Upload failed.',
        });
      }
    } finally {
      runningRef.current = null;
      busyRef.current = false;
      void runNext();
    }
  };

  const enqueue = (jobs: UploadJob[]) => {
    if (jobs.length === 0) return;
    setItems((current) => [
      ...current,
      ...jobs.map((job) => ({
        id: job.id,
        name: job.file.name,
        key: job.key,
        status: 'queued' as const,
        progress: 0,
        error: null,
        file: null,
      })),
    ]);
    for (const job of jobs) {
      queueRef.current.push({ job, controller: new AbortController() });
    }
    void runNext();
  };

  /** Cancels a queued upload (removed) or the running one (aborted). */
  const cancel = (id: string) => {
    const index = queueRef.current.findIndex((pending) => pending.job.id === id);
    if (index >= 0) {
      queueRef.current.splice(index, 1);
      patch(id, { status: 'canceled' });
      return;
    }
    if (runningRef.current?.job.id === id) runningRef.current.controller.abort();
  };

  /** Removes finished rows from the panel. */
  const dismissFinished = () => {
    setItems((current) =>
      current.filter((item) => item.status === 'queued' || item.status === 'uploading'),
    );
  };

  return { items, enqueue, cancel, dismissFinished };
}
