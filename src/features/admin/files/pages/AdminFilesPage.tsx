import '../styles/files-admin.css';
import { useRef, useState } from 'react';
import {
  Button,
  type ButtonStatus,
  Checkbox,
  DataTable,
  DataToolbar,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  NotionPage,
  NotionTitle,
  Pagination,
  toast,
  type DataTableColumn,
} from '@/shared/components';
import { getErrorMessage } from '@/shared/services/apiError';
import { AdminFilesSkeleton } from './AdminFilesSkeleton';
import { ADMIN_FILES_PAGE_SIZE, useAdminFiles } from '../hooks/useAdminFiles';
import type { AdminFileDto } from '../types';
import { useFileDownload } from '@/features/operations';
import { safeHttpUrl } from '@/shared/utils';

// SCR-F8-17: platform file library - upload (multipart, 25 MB server limit)
// and browse files with public/private visibility. SCR-F8-08: each row has
// a download action resolving a signed URL via OPS-20.

function formatBytes(bytes: number | null): string {
  if (bytes === null) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AdminFilesPage() {
  const [page, setPage] = useState(1);
  const [isPublic, setIsPublic] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { query, upload } = useAdminFiles(page);
  const uploadStatus: ButtonStatus = upload.isPending
    ? 'loading'
    : upload.isSuccess
      ? 'success'
      : upload.isError
        ? 'error'
        : 'idle';
  const download = useFileDownload();

  const handleDownload = (fileId: number) => {
    download.mutate(fileId, {
      onSuccess: (result) => {
        const url = safeHttpUrl(result.downloadUrl);
        if (url) window.open(url, '_blank', 'noopener,noreferrer');
        else toast.error('The download link is not valid. Ask for the file to be uploaded again.');
      },
      onError: (error) =>
        toast.error(getErrorMessage(error, 'Could not get a download link. Try again.')),
    });
  };

  const handleUpload = (file: File | undefined) => {
    if (!file) return;
    upload.mutate(
      { file, isPublic },
      {
        onSuccess: () => {
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
        },
        onError: (error) =>
          toast.error(getErrorMessage(error, `${file.name} was not uploaded. Try again.`)),
      },
    );
  };

  const columns: DataTableColumn<AdminFileDto>[] = [
    {
      id: 'fileName',
      header: 'File',
      sortValue: (file) => file.fileName.toLowerCase(),
      render: (file) => (
        <>
          <div className="font-mono text-sm font-medium text-card-foreground">{file.fileName}</div>
          <div className="text-xs text-muted">{file.mimeType ?? 'unknown type'}</div>
        </>
      ),
    },
    {
      id: 'visibility',
      header: 'Visibility',
      hideBelow: 'sm',
      nowrap: true,
      sortValue: (file) => (file.isPublic ? 1 : 0),
      render: (file) => (
        <span className="files-admin-page__item-visibility" data-public={file.isPublic}>
          <Icon name={file.isPublic ? 'globe' : 'lock'} size={16} />
          {file.isPublic ? 'Public' : 'Private'}
        </span>
      ),
    },
    {
      id: 'size',
      header: 'Size',
      hideBelow: 'md',
      align: 'end',
      nowrap: true,
      muted: true,
      sortValue: (file) => file.fileSizeBytes ?? 0,
      render: (file) => formatBytes(file.fileSizeBytes),
    },
    {
      id: 'downloads',
      header: 'Downloads',
      hideBelow: 'lg',
      align: 'end',
      muted: true,
      sortValue: (file) => file.downloadsCount,
      render: (file) => file.downloadsCount,
    },
    {
      id: 'createdAt',
      header: 'Uploaded',
      hideBelow: 'lg',
      align: 'end',
      nowrap: true,
      muted: true,
      sortValue: (file) => new Date(file.createdAt).getTime(),
      render: (file) => new Date(file.createdAt).toLocaleDateString(),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (file) => (
        <IconButton
          icon="download"
          label={`Download ${file.fileName}`}
          isLoading={download.isPending && download.variables === file.fileId}
          disabled={download.isPending}
          onClick={() => handleDownload(file.fileId)}
        />
      ),
    },
  ];

  return (
    <NotionPage>
      <NotionTitle
        icon="file"
        title="File library"
        actions={
          <Button
            variant="primary"
            size="sm"
            iconName="upload"
            onClick={() => fileInputRef.current?.click()}
            status={uploadStatus}
            statusLabels={{ loading: 'Uploading…', success: 'Uploaded', error: "Couldn't upload" }}
            onStatusSettled={() => upload.reset()}
            disabled={upload.isPending}
          >
            Upload file
          </Button>
        }
      />

      <section className="grid gap-4" aria-label="Files">
        <DataToolbar>
          <Checkbox
            label="Upload as public (no entitlement required)"
            checked={isPublic}
            onChange={(event) => setIsPublic(event.target.checked)}
          />
          <input
            ref={fileInputRef}
            type="file"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => handleUpload(event.target.files?.[0])}
          />
        </DataToolbar>

        {query.isError ? (
          <ErrorState
            title="Could not load files"
            error={query.error}
            onRetry={() => void query.refetch()}
            retrying={query.isRefetching}
          />
        ) : query.isLoading ? (
          <AdminFilesSkeleton />
        ) : query.data && query.data.data.length > 0 ? (
          <>
            <DataTable
              label="Files"
              rows={query.data.data}
              rowKey={(file) => file.fileId}
              columns={columns}
              busy={query.isPlaceholderData}
            />
            <Pagination
              page={page}
              pageSize={ADMIN_FILES_PAGE_SIZE}
              total={query.data.total}
              totalPages={Math.max(1, Math.ceil(query.data.total / ADMIN_FILES_PAGE_SIZE))}
              onPageChange={setPage}
              isLoading={query.isPlaceholderData}
            />
          </>
        ) : (
          <EmptyState icon="file" title="No files uploaded yet" />
        )}
      </section>
    </NotionPage>
  );
}

export default AdminFilesPage;
