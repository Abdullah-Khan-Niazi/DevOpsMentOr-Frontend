import { useState } from 'react';
import { Button, Icon, Input, IconButton } from '@/shared/components';
import { isHttpUrl, isMediaKeyValue, fileNameFromKey } from '../utils';
import { MediaPicker } from './MediaPicker';

export interface VideoSourceFieldProps {
  /** An R2 object key, an http(s) URL, or empty. */
  value: string;
  onChange: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

/**
 * Lesson video source: a video from the media library (stored as its R2 key)
 * or a pasted http(s) URL. Choosing one clears the other.
 */
export function VideoSourceField({
  value,
  onChange,
  error,
  disabled = false,
}: VideoSourceFieldProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const hasKey = isMediaKeyValue(value);
  const url = isHttpUrl(value) ? value : '';

  return (
    <div className="flex flex-col gap-3">
      <span className="input-label">Video file</span>
      {hasKey ? (
        <div className="flex items-center gap-3 rounded-lg border border-paper-line px-3 py-2">
          <Icon name="video" size={18} className="shrink-0 text-muted" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium">{fileNameFromKey(value)}</div>
            <div className="truncate font-mono text-xs text-muted">{value}</div>
          </div>
          <Button variant="ghost" size="sm" disabled={disabled} onClick={() => setPickerOpen(true)}>
            Change
          </Button>
          <IconButton
            icon="x"
            label="Remove video file"
            size="sm"
            disabled={disabled}
            onClick={() => onChange('')}
          />
        </div>
      ) : (
        <div>
          <Button
            variant="secondary"
            size="sm"
            iconName="video"
            disabled={disabled}
            onClick={() => setPickerOpen(true)}
          >
            Choose video from library
          </Button>
        </div>
      )}
      <Input
        label="Or paste a video URL"
        type="url"
        placeholder="https://"
        value={url}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        error={error}
        hint="Use either a library file or an https link, not both."
      />
      <MediaPicker
        open={pickerOpen}
        kind="video"
        title="Choose a video"
        onClose={() => setPickerOpen(false)}
        onSelect={(file) => onChange(file.key)}
      />
    </div>
  );
}
