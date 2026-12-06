import { Button, Icon, IconButton, ProgressBar } from '@/shared/components';
import type { UploadItem } from '../hooks/useUploadQueue';

export interface MediaUploadPanelProps {
  items: UploadItem[];
  onCancel: (id: string) => void;
  onDismissFinished: () => void;
}

const STATUS_TEXT: Record<UploadItem['status'], string> = {
  queued: 'Waiting',
  uploading: 'Uploading',
  done: 'Uploaded',
  error: 'Failed',
  canceled: 'Canceled',
};

/** Per-file upload progress with cancel. */
export function MediaUploadPanel({ items, onCancel, onDismissFinished }: MediaUploadPanelProps) {
  if (items.length === 0) return null;
  const finished = items.some(
    (item) => item.status === 'done' || item.status === 'error' || item.status === 'canceled',
  );

  return (
    <section
      aria-label="Uploads"
      className="flex flex-col gap-2 rounded-lg border border-paper-line bg-pearl-100 p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">Uploads</h3>
        {finished ? (
          <Button variant="ghost" size="sm" onClick={onDismissFinished}>
            Clear finished
          </Button>
        ) : null}
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((item) => {
          const active = item.status === 'queued' || item.status === 'uploading';
          return (
            <li key={item.id} className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-sm">
                <Icon
                  name={
                    item.status === 'error' ? 'error' : item.status === 'done' ? 'check' : 'upload'
                  }
                  size={16}
                  className="shrink-0 text-muted"
                />
                <span className="min-w-0 flex-1 truncate" title={item.key}>
                  {item.name}
                </span>
                <span className="shrink-0 text-xs text-muted">
                  {STATUS_TEXT[item.status]}
                  {item.status === 'uploading' ? ` ${Math.round(item.progress * 100)}%` : ''}
                </span>
                {active ? (
                  <IconButton
                    icon="x"
                    label={`Cancel upload of ${item.name}`}
                    size="sm"
                    onClick={() => onCancel(item.id)}
                  />
                ) : null}
              </div>
              {item.status === 'uploading' || item.status === 'queued' ? (
                <ProgressBar
                  label={`Upload progress for ${item.name}`}
                  value={Math.round(item.progress * 100)}
                  max={100}
                  size="sm"
                  indeterminate={item.status === 'queued'}
                />
              ) : null}
              {item.error ? <p className="text-xs text-error">{item.error}</p> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
