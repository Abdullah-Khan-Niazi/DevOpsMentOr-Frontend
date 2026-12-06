import { useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import {
  Button,
  DataTable,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Input,
  LoadingState,
  Modal,
  Pagination,
  SearchInput,
  toast,
  type DataTableColumn,
  type IconName,
} from '@/shared/components';
import { useClientTable, useDebounce, usePermission } from '@/shared/hooks';
import { MediaBreadcrumb } from './MediaBreadcrumb';
import { MediaDeleteDialog } from './MediaDeleteDialog';
import { MediaPreviewDialog } from './MediaPreviewDialog';
import { MediaRenameDialog } from './MediaRenameDialog';
import { MediaUploadPanel } from './MediaUploadPanel';
import { MediaUsageDialog } from './MediaUsageDialog';
import {
  useInvalidateMedia,
  useMediaFolder,
  useMediaSearch,
  useSyncMedia,
} from '../hooks/useMedia';
import { useUploadQueue, type UploadJob } from '../hooks/useUploadQueue';
import { UPLOAD_ACCEPT, isValidMediaKey, validateUploadFile } from '../services/upload';
import type { MediaFileDto, MediaListingEntry } from '../types';
import {
  KIND_LABEL,
  folderNameOf,
  folderPrefixOf,
  formatBytes,
  joinKey,
  kindOf,
  normalizePrefix,
  validateFolderName,
} from '../utils';

const MANAGE_PERMISSION = 'platform.curriculum.manage';
const PAGE_SIZE = 50;
/** Rows per page while browsing a folder (the listing arrives whole). */
const FOLDER_PAGE_SIZE = 50;

type MediaGridRow =
  | { kind: 'folder'; id: string; folder: string }
  | { kind: 'file'; id: string; entry: MediaListingEntry };

let uploadSequence = 0;
function nextUploadId(): string {
  uploadSequence += 1;
  return `upload-${uploadSequence}`;
}

/** Parent folder prefix of a folder prefix ("A/B/" -> "A/", "A/" -> ""). */
function parentPrefixOf(folder: string): string {
  return folder.slice(0, folder.lastIndexOf('/', folder.length - 2) + 1);
}

function extensionOf(name: string): string {
  return name.slice(name.lastIndexOf('.') + 1).toLowerCase();
}

interface FileTarget {
  fileId: number;
  fileName: string;
}

/**
 * Admin media library (curriculum "Media" tab): folder browser over the R2 bucket,
 * search, upload queue, sync, and per-file preview, usage, rename, replace and delete.
 */
export function MediaLibrary() {
  const canManage = usePermission(MANAGE_PERMISSION);
  const invalidate = useInvalidateMedia();
  const sync = useSyncMedia();

  const [prefix, setPrefix] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const query = useDebounce(searchInput.trim(), 300);
  const searching = query.length > 0;
  const [page, setPage] = useState(1);
  // Folders created on the client; they appear in listings once a file lands in them.
  const [pendingFolders, setPendingFolders] = useState<string[]>([]);

  const folderQuery = useMediaFolder(prefix, !searching);
  const searchQuery = useMediaSearch({ q: query, page, pageSize: PAGE_SIZE }, searching);

  const [previewFile, setPreviewFile] = useState<MediaFileDto | null>(null);
  const [usageTarget, setUsageTarget] = useState<FileTarget | null>(null);
  const [renameFile, setRenameFile] = useState<MediaFileDto | null>(null);
  const [deleteFile, setDeleteFile] = useState<MediaFileDto | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<MediaFileDto | null>(null);
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderError, setNewFolderError] = useState<string | null>(null);

  const uploadInputRef = useRef<HTMLInputElement>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

  const uploads = useUploadQueue(() => void invalidate());

  const listing = folderQuery.data;
  const existingKeys = new Set((listing?.files ?? []).map((entry) => entry.key));

  function navigate(next: string) {
    setPrefix(normalizePrefix(next));
    setPage(1);
  }

  /* ── Uploads ─────────────────────────────────────────────────────── */

  function queueFiles(files: File[], replace: MediaFileDto | null) {
    const jobs: UploadJob[] = [];
    for (const file of files) {
      const check = validateUploadFile(file);
      if (check.error) {
        toast.error(`${file.name}: ${check.error}`);
        continue;
      }
      let key: string;
      if (replace) {
        if (extensionOf(file.name) !== extensionOf(replace.key)) {
          toast.error(`Choose a .${extensionOf(replace.key)} file to replace ${replace.fileName}.`);
          continue;
        }
        key = replace.key;
      } else {
        key = joinKey(prefix, file.name);
        if (existingKeys.has(key)) {
          toast.error(`${file.name} already exists here. Use Replace on its row to overwrite it.`);
          continue;
        }
      }
      if (!isValidMediaKey(key)) {
        toast.error(`${file.name} has characters that cannot be stored. Rename the file first.`);
        continue;
      }
      jobs.push({ id: nextUploadId(), file, key, replaceFileId: replace?.fileId });
    }
    uploads.enqueue(jobs);
  }

  function onUploadPicked(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    queueFiles(files, null);
  }

  function onReplacePicked(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    const target = replaceTarget;
    setReplaceTarget(null);
    if (target && files[0]) queueFiles([files[0]], target);
  }

  function startReplace(file: MediaFileDto) {
    setReplaceTarget(file);
    replaceInputRef.current?.click();
  }

  /* ── Folders and sync ────────────────────────────────────────────── */

  const folderOptions = (() => {
    const names = new Set<string>();
    for (const folder of listing?.folders ?? []) names.add(folderPrefixOf(folder, prefix));
    for (const folder of pendingFolders) {
      if (parentPrefixOf(folder) === prefix) names.add(folder);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  })();

  function submitFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = validateFolderName(newFolderName);
    if (error) {
      setNewFolderError(error);
      return;
    }
    const folder = joinKey(prefix, `${newFolderName.trim()}/`);
    setPendingFolders((current) => (current.includes(folder) ? current : [...current, folder]));
    setFolderDialogOpen(false);
    setNewFolderName('');
    setNewFolderError(null);
    navigate(folder);
    toast.info('Folder created. Upload a file into it to keep it in the bucket.');
  }

  async function runSync() {
    try {
      const result = await sync.mutateAsync('');
      toast.success(
        `Synced ${result.scanned} objects: ${result.created} new, ${result.updated} updated, ${result.removed} removed.`,
      );
    } catch (error) {
      toast.error(error);
    }
  }

  /* ── Rows ────────────────────────────────────────────────────────── */

  const rowHandlers: RowHandlers = {
    canManage,
    onPreview: setPreviewFile,
    onUsage: (file) => setUsageTarget({ fileId: file.fileId, fileName: file.fileName }),
    onRename: setRenameFile,
    onReplace: startReplace,
    onDelete: setDeleteFile,
  };

  const columns: DataTableColumn<MediaGridRow>[] = [
    {
      id: 'name',
      header: 'Name',
      render: (row) =>
        row.kind === 'folder' ? (
          <button
            type="button"
            className="flex min-w-0 items-center gap-2 rounded text-left text-sm font-medium hover:underline"
            onClick={() => navigate(row.folder)}
          >
            <Icon name="layers" size={16} className="shrink-0 text-muted" />
            <span>{folderNameOf(row.folder, prefix)}/</span>
          </button>
        ) : (
          <div className="flex min-w-0 items-center gap-2">
            <Icon name="file" size={16} className="shrink-0 text-muted" />
            <div className="min-w-0">
              <div className="text-sm" title={row.entry.key}>
                {row.entry.fileName}
              </div>
              {searching ? (
                <div className="font-mono text-xs text-muted">{row.entry.key}</div>
              ) : null}
            </div>
          </div>
        ),
    },
    {
      id: 'type',
      header: 'Type',
      hideBelow: 'md',
      nowrap: true,
      muted: true,
      render: (row) =>
        row.kind === 'folder'
          ? 'Folder'
          : row.entry.fileId !== null
            ? KIND_LABEL[kindOf(row.entry.key, (row.entry as MediaFileDto).mimeType)]
            : '—',
    },
    {
      id: 'size',
      header: 'Size',
      hideBelow: 'lg',
      nowrap: true,
      muted: true,
      render: (row) => (row.kind === 'folder' ? '' : formatBytes(row.entry.sizeBytes)),
    },
    {
      id: 'usage',
      header: 'Usage',
      hideBelow: 'sm',
      nowrap: true,
      render: (row) => {
        if (row.kind === 'folder') return null;
        const file = row.entry.fileId !== null ? (row.entry as MediaFileDto) : null;
        return file ? (
          <span className="text-xs text-muted">
            {file.usageCount} {file.usageCount === 1 ? 'use' : 'uses'}
          </span>
        ) : (
          <span className="text-xs text-muted">Not synced</span>
        );
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      nowrap: true,
      render: (row) =>
        row.kind === 'file' ? <MediaFileActions entry={row.entry} handlers={rowHandlers} /> : null,
    },
  ];
  const folderRows: MediaGridRow[] = searching
    ? []
    : [
        ...folderOptions.map((folder) => ({
          kind: 'folder' as const,
          id: `folder-${folder}`,
          folder,
        })),
        ...(listing?.files ?? []).map((entry) => ({
          kind: 'file' as const,
          id: entry.key,
          entry,
        })),
      ];
  const folderTable = useClientTable(folderRows, columns, {
    pageSize: FOLDER_PAGE_SIZE,
    resetKey: prefix,
  });

  let body: ReactNode;
  if (searching) {
    const result = searchQuery.data;
    if (!result) {
      body = searchQuery.isError ? (
        <ErrorState error={searchQuery.error} onRetry={() => void searchQuery.refetch()} />
      ) : (
        <LoadingState label="Searching media" />
      );
    } else if (result.items.length === 0) {
      body = <EmptyState title="No files match" icon="file" message="Try another search term." />;
    } else {
      body = (
        <>
          <DataTable
            label="Media search results"
            rows={result.items.map((file) => ({
              kind: 'file' as const,
              id: file.key,
              entry: file,
            }))}
            rowKey={(row) => row.id}
            columns={columns}
          />
          <Pagination
            page={result.page}
            pageSize={result.pageSize}
            total={result.total}
            totalPages={Math.max(1, Math.ceil(result.total / result.pageSize))}
            onPageChange={setPage}
          />
        </>
      );
    }
  } else if (folderQuery.isPending) {
    body = <LoadingState label="Loading folder" />;
  } else if (folderQuery.isError) {
    body = <ErrorState error={folderQuery.error} onRetry={() => void folderQuery.refetch()} />;
  } else {
    const files = listing?.files ?? [];
    body =
      folderOptions.length === 0 && files.length === 0 ? (
        <EmptyState
          title="This folder is empty"
          icon="file"
          message={
            canManage
              ? 'Upload files here, or run Sync from R2 to register files already in the bucket.'
              : 'No files have been added here yet.'
          }
        />
      ) : (
        <>
          <DataTable
            label="Media files"
            rows={folderTable.rows}
            rowKey={(row) => row.id}
            columns={columns}
          />
          <Pagination {...folderTable.pagination} />
        </>
      );
  }

  return (
    <section className="flex min-w-0 flex-col gap-4" aria-label="Media library">
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full sm:w-64">
          <SearchInput
            label="Search media"
            size="sm"
            value={searchInput}
            onValueChange={(next) => {
              setSearchInput(next);
              setPage(1);
            }}
          />
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {canManage ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                iconName="sync"
                isLoading={sync.isPending}
                onClick={() => void runSync()}
              >
                Sync from R2
              </Button>
              <Button
                variant="secondary"
                size="sm"
                iconName="plus"
                disabled={searching}
                onClick={() => {
                  setNewFolderName('');
                  setNewFolderError(null);
                  setFolderDialogOpen(true);
                }}
              >
                New folder
              </Button>
              <Button
                variant="primary"
                size="sm"
                iconName="upload"
                disabled={searching}
                onClick={() => uploadInputRef.current?.click()}
              >
                Upload
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {searching ? (
        <p className="text-sm text-muted">
          Searching all folders.{' '}
          <button type="button" className="underline" onClick={() => setSearchInput('')}>
            Clear search
          </button>
        </p>
      ) : (
        <MediaBreadcrumb prefix={prefix} onNavigate={navigate} />
      )}

      <MediaUploadPanel
        items={uploads.items}
        onCancel={uploads.cancel}
        onDismissFinished={uploads.dismissFinished}
      />

      <div className="min-w-0">{body}</div>

      <input
        ref={uploadInputRef}
        type="file"
        multiple
        accept={UPLOAD_ACCEPT}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={onUploadPicked}
      />
      <input
        ref={replaceInputRef}
        type="file"
        accept={UPLOAD_ACCEPT}
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={onReplacePicked}
      />

      <MediaPreviewDialog file={previewFile} onClose={() => setPreviewFile(null)} />
      <MediaUsageDialog
        fileId={usageTarget?.fileId ?? null}
        fileName={usageTarget?.fileName ?? ''}
        onClose={() => setUsageTarget(null)}
      />
      <MediaRenameDialog file={renameFile} onClose={() => setRenameFile(null)} />
      <MediaDeleteDialog file={deleteFile} onClose={() => setDeleteFile(null)} />

      <Modal
        open={folderDialogOpen}
        onClose={() => setFolderDialogOpen(false)}
        title="New folder"
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setFolderDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="media-folder-form">
              Create folder
            </Button>
          </>
        }
      >
        <form
          id="media-folder-form"
          onSubmit={submitFolder}
          noValidate
          className="flex flex-col gap-3"
        >
          <Input
            label="Folder name"
            hint={`Created inside ${normalizePrefix(prefix) || 'the bucket root'}`}
            value={newFolderName}
            onChange={(event) => setNewFolderName(event.target.value)}
            error={newFolderError ?? undefined}
            autoComplete="off"
          />
        </form>
      </Modal>
    </section>
  );
}

interface RowHandlers {
  canManage: boolean;
  onPreview: (file: MediaFileDto) => void;
  onUsage: (file: MediaFileDto) => void;
  onRename: (file: MediaFileDto) => void;
  onReplace: (file: MediaFileDto) => void;
  onDelete: (file: MediaFileDto) => void;
}

/** File actions; unsynced R2 objects (no `fileId`) keep the buttons but disable them. */
function MediaFileActions({
  entry,
  handlers,
}: {
  entry: MediaListingEntry;
  handlers: RowHandlers;
}) {
  const file = entry.fileId !== null ? (entry as MediaFileDto) : null;
  const actions: Array<{ icon: IconName; label: string; onClick: () => void; show: boolean }> = [
    {
      icon: 'visibility',
      label: 'Preview',
      onClick: () => file && handlers.onPreview(file),
      show: true,
    },
    { icon: 'link', label: 'Usage', onClick: () => file && handlers.onUsage(file), show: true },
    {
      icon: 'edit',
      label: 'Rename or move',
      onClick: () => file && handlers.onRename(file),
      show: handlers.canManage,
    },
    {
      icon: 'upload',
      label: 'Replace file',
      onClick: () => file && handlers.onReplace(file),
      show: handlers.canManage,
    },
    {
      icon: 'delete',
      label: 'Delete',
      onClick: () => file && handlers.onDelete(file),
      show: handlers.canManage,
    },
  ];
  return (
    <div className="flex items-center justify-end gap-1">
      {actions
        .filter((action) => action.show)
        .map((action) => (
          <IconButton
            key={action.label}
            icon={action.icon}
            label={`${action.label}: ${entry.fileName}`}
            size="sm"
            tone={action.icon === 'delete' ? 'danger' : 'default'}
            disabled={file === null}
            onClick={action.onClick}
          />
        ))}
    </div>
  );
}

export default MediaLibrary;
