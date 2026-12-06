import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import {
  Button,
  EmptyState,
  ErrorState,
  FieldError,
  Icon,
  LoadingState,
  Modal,
  ProgressBar,
  SearchInput,
  TabSwitcher,
  toast,
  type TabSwitcherItem,
} from '@/shared/components';
import { useDebounce } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import {
  useInvalidateMedia,
  useMediaFolder,
  useMediaSearch,
  useSyncMedia,
} from '../hooks/useMedia';
import { UPLOAD_ACCEPT, uploadMediaFile, validateUploadFile } from '../services/upload';
import type { MediaFileDto } from '../types';
import {
  KIND_LABEL,
  type MediaKind,
  folderNameOf,
  folderPrefixOf,
  formatBytes,
  joinKey,
  kindOf,
  normalizePrefix,
} from '../utils';
import { MediaBreadcrumb } from './MediaBreadcrumb';

/** Which kinds the picker offers: decks are PDFs, videos are MP4/WebM. */
export type MediaPickerKind = 'deck' | 'video' | 'any';

export interface MediaPickerProps {
  open: boolean;
  onClose: () => void;
  onSelect: (file: MediaFileDto) => void;
  /** Kind the filter starts on (and the only one offered when not "any"). */
  kind: MediaPickerKind;
  title?: string;
}

type FilterValue = MediaKind | 'all';

const FILTER_ITEMS: ReadonlyArray<TabSwitcherItem<FilterValue>> = [
  { id: 'deck', label: 'Decks (PDF)', icon: 'slides' },
  { id: 'video', label: 'Videos', icon: 'video' },
  { id: 'all', label: 'All', icon: 'file' },
];

const PAGE_SIZE = 100;

function matchesFilter(entry: { key: string; mimeType: string | null }, filter: FilterValue) {
  return filter === 'all' || kindOf(entry.key, entry.mimeType) === filter;
}

/** Dialog that picks a synced R2 file, with browsing, search and an inline upload. */
export function MediaPicker({ open, onClose, onSelect, kind, title }: MediaPickerProps) {
  const initialFilter: FilterValue = kind === 'deck' ? 'deck' : kind === 'video' ? 'video' : 'all';
  const [filter, setFilter] = useState<FilterValue>(initialFilter);
  const [prefix, setPrefix] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const query = useDebounce(searchInput.trim(), 300);
  const searching = query.length > 0;
  const [uploading, setUploading] = useState<{ name: string; progress: number } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const invalidate = useInvalidateMedia();
  const sync = useSyncMedia();

  const folderQuery = useMediaFolder(prefix, open && !searching);
  const searchQuery = useMediaSearch({ q: query, pageSize: PAGE_SIZE, page: 1 }, open && searching);

  const acceptLabel = kind === 'deck' ? 'PDF' : kind === 'video' ? 'MP4 or WebM' : 'supported file';

  function choose(file: MediaFileDto) {
    onSelect(file);
    onClose();
  }

  async function uploadNew(file: File) {
    setUploadError(null);
    const check = validateUploadFile(file);
    if (check.error) {
      setUploadError(`${file.name}: ${check.error}`);
      return;
    }
    if (filter !== 'all' && kindOf(file.name, null) !== filter) {
      setUploadError(`Choose a ${acceptLabel} file.`);
      return;
    }
    const key = joinKey(prefix, file.name);
    setUploading({ name: file.name, progress: 0 });
    try {
      const uploaded = await uploadMediaFile({
        key,
        file,
        onProgress: (fraction) => setUploading({ name: file.name, progress: fraction }),
      });
      await invalidate();
      toast.success(`Uploaded ${uploaded.fileName}`);
      choose(uploaded);
    } catch (error) {
      setUploadError(getErrorMessage(error));
    } finally {
      setUploading(null);
    }
  }

  function onFilePicked(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void uploadNew(file);
  }

  // Listing rows: folders (navigate) and files (choose when synced).
  let body: ReactNode;
  if (searching) {
    const result = searchQuery.data;
    if (!result) {
      body = searchQuery.isError ? (
        <ErrorState error={searchQuery.error} onRetry={() => void searchQuery.refetch()} />
      ) : (
        <LoadingState label="Searching media" />
      );
    } else {
      const files = result.items.filter((file) => matchesFilter(file, filter));
      body =
        files.length === 0 ? (
          <EmptyState
            title="No matching files"
            icon="file"
            message="Try another search or filter."
          />
        ) : (
          <FileRows files={files} onChoose={choose} />
        );
    }
  } else if (folderQuery.isPending) {
    body = <LoadingState label="Loading folder" />;
  } else if (folderQuery.isError) {
    body = <ErrorState error={folderQuery.error} onRetry={() => void folderQuery.refetch()} />;
  } else {
    const listing = folderQuery.data;
    const folders = (listing.folders ?? []).map((folder) => folderPrefixOf(folder, prefix));
    const files = listing.files.filter(
      (entry): entry is MediaFileDto => entry.fileId !== null && matchesFilter(entry, filter),
    );
    const unsynced = listing.files.filter(
      (entry) => entry.fileId === null && matchesFilter(entry, filter),
    ).length;
    body = (
      <>
        {folders.length === 0 && files.length === 0 ? (
          <EmptyState
            title="Nothing here"
            icon="file"
            message={`No ${acceptLabel} files in this folder yet.`}
          />
        ) : (
          <ul className="flex flex-col divide-y divide-paper-line">
            {folders.map((folder) => (
              <li key={`folder-${folder}`}>
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-pearl-100"
                  onClick={() => setPrefix(normalizePrefix(folder))}
                >
                  <Icon name="layers" size={16} className="text-muted" />
                  <span className="truncate font-medium">{folderNameOf(folder, prefix)}/</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {files.length > 0 ? <FileRows files={files} onChoose={choose} /> : null}
        {unsynced > 0 ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span>{unsynced} file(s) in R2 are not registered yet.</span>
            <Button
              variant="ghost"
              size="sm"
              isLoading={sync.isPending}
              onClick={() =>
                sync
                  .mutateAsync('')
                  .then(() => toast.success('Synced from R2.'))
                  .catch((error: unknown) => toast.error(error))
              }
            >
              Sync from R2
            </Button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title={title ?? 'Choose a file'} size="lg">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 flex-1 sm:max-w-xs">
            <SearchInput
              label="Search files"
              size="sm"
              value={searchInput}
              onValueChange={setSearchInput}
            />
          </div>
          {kind === 'any' ? (
            <TabSwitcher
              items={FILTER_ITEMS}
              value={filter}
              onChange={setFilter}
              ariaLabel="File kind"
              size="sm"
            />
          ) : null}
          <div className="ml-auto">
            <Button
              variant="secondary"
              size="sm"
              iconName="upload"
              disabled={uploading !== null}
              onClick={() => fileInputRef.current?.click()}
            >
              Upload new
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept={UPLOAD_ACCEPT}
            className="hidden"
            aria-hidden="true"
            tabIndex={-1}
            onChange={onFilePicked}
          />
        </div>

        {uploading ? (
          <div className="flex flex-col gap-1">
            <span className="text-sm">Uploading {uploading.name}…</span>
            <ProgressBar
              label={`Upload progress for ${uploading.name}`}
              value={Math.round(uploading.progress * 100)}
              max={100}
              size="sm"
            />
          </div>
        ) : null}
        <FieldError id="media-picker-upload-error" message={uploadError} />

        {searching ? (
          <p className="text-sm text-muted">Searching all folders.</p>
        ) : (
          <MediaBreadcrumb prefix={prefix} onNavigate={setPrefix} />
        )}
        <div className="max-h-[55vh] min-h-40 overflow-y-auto rounded-lg border border-paper-line">
          {body}
        </div>
        <p className="text-xs text-muted">
          Accepted: {acceptLabel}. Only synced files can be chosen.
        </p>
      </div>
    </Modal>
  );
}

function FileRows({
  files,
  onChoose,
}: {
  files: MediaFileDto[];
  onChoose: (file: MediaFileDto) => void;
}) {
  return (
    <ul className="flex flex-col divide-y divide-paper-line">
      {files.map((file) => (
        <li key={file.fileId}>
          <button
            type="button"
            className="flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-pearl-100"
            onClick={() => onChoose(file)}
          >
            <Icon name="file" size={16} className="shrink-0 text-muted" />
            <span className="min-w-0 flex-1 truncate" title={file.key}>
              {file.fileName}
            </span>
            <span className="shrink-0 text-xs text-muted">
              {KIND_LABEL[kindOf(file.key, file.mimeType)]}
            </span>
            <span className="shrink-0 text-xs text-muted">{formatBytes(file.sizeBytes)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
