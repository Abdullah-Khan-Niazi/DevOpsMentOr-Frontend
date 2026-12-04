import { useRef, useState } from 'react';
import { Button, InlineAlert, type ButtonStatus } from '@/shared/components';

import { asApiError, describeAuthFailure } from '@/shared/utils';
import { useAvatarUpload, useCoverUpload } from '../hooks';
import { resolveAssetUrl } from '../services';

const ACCEPTED = 'image/jpeg,image/png,image/webp';
const MAX_BYTES = 5 * 1024 * 1024;

interface MediaUploadProps {
  avatarUrl: string | null;
  coverPhotoUrl: string | null;
}

function uploadStatus(status: 'idle' | 'pending' | 'success' | 'error'): ButtonStatus {
  return status === 'pending' ? 'loading' : status;
}

export function MediaUpload({ avatarUrl, coverPhotoUrl }: MediaUploadProps) {
  const avatarRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const [previewAvatar, setPreviewAvatar] = useState<string | null>(null);
  const [previewCover, setPreviewCover] = useState<string | null>(null);
  const [avatarProblem, setAvatarProblem] = useState<string | null>(null);
  const [coverProblem, setCoverProblem] = useState<string | null>(null);

  const avatarUpload = useAvatarUpload();
  const coverUpload = useCoverUpload();

  const validate = (file: File): string | null => {
    if (!ACCEPTED.split(',').includes(file.type)) {
      return `"${file.name}" is not a JPEG, PNG or WebP image. Choose a file in one of those formats.`;
    }
    if (file.size > MAX_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1);
      return `This image is ${mb} MB. Choose one that is 5 MB or smaller.`;
    }
    return null;
  };

  const pickAvatar = (file: File | undefined) => {
    if (!file) return;
    const problem = validate(file);
    if (problem) {
      setAvatarProblem(problem);
      return;
    }
    setAvatarProblem(null);
    avatarUpload.mutate(file, {
      onSuccess: () => {
        setPreviewAvatar(null);
        if (avatarRef.current) avatarRef.current.value = '';
      },
      onError: (error) => {
        setAvatarProblem(describeAuthFailure(asApiError(error), 'upload the avatar'));
        setPreviewAvatar(null);
      },
    });
  };

  const pickCover = (file: File | undefined) => {
    if (!file) return;
    const problem = validate(file);
    if (problem) {
      setCoverProblem(problem);
      return;
    }
    setCoverProblem(null);
    coverUpload.mutate(file, {
      onSuccess: () => {
        setPreviewCover(null);
        if (coverRef.current) coverRef.current.value = '';
      },
      onError: (error) => {
        setCoverProblem(describeAuthFailure(asApiError(error), 'upload the cover photo'));
        setPreviewCover(null);
      },
    });
  };

  const currentAvatar = previewAvatar ?? resolveAssetUrl(avatarUrl);
  const currentCover = previewCover ?? resolveAssetUrl(coverPhotoUrl);

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="mb-2 text-sm font-semibold text-card-foreground">Profile picture</h3>
        {currentAvatar ? (
          <img
            src={currentAvatar}
            alt="Current avatar"
            width={96}
            height={96}
            decoding="async"
            className="mb-3 h-24 w-24 rounded-full object-cover"
          />
        ) : (
          <div className="mb-3 flex h-24 w-24 items-center justify-center rounded-full bg-secondary text-sm text-muted">
            No avatar
          </div>
        )}
        <input
          ref={avatarRef}
          type="file"
          accept={ACCEPTED}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              setPreviewAvatar(URL.createObjectURL(file));
              pickAvatar(file);
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          status={uploadStatus(avatarUpload.status)}
          statusLabels={{
            loading: 'Uploading avatar…',
            success: 'Avatar updated',
            error: "Couldn't upload",
          }}
          onStatusSettled={() => avatarUpload.reset()}
          onClick={() => avatarRef.current?.click()}
        >
          Upload avatar
        </Button>
        <p className="mt-2 text-xs text-muted">JPEG, PNG or WebP up to 5 MB.</p>
        {avatarProblem ? (
          <InlineAlert tone="error" className="mt-3">
            {avatarProblem}
          </InlineAlert>
        ) : null}
      </div>

      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="mb-2 text-sm font-semibold text-card-foreground">Cover photo</h3>
        {currentCover ? (
          <img
            src={currentCover}
            alt="Current cover"
            width={640}
            height={96}
            decoding="async"
            className="mb-3 h-24 w-full rounded-md object-cover"
          />
        ) : (
          <div className="mb-3 flex h-24 w-full items-center justify-center rounded-md bg-secondary text-sm text-muted">
            No cover photo
          </div>
        )}
        <input
          ref={coverRef}
          type="file"
          accept={ACCEPTED}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              setPreviewCover(URL.createObjectURL(file));
              pickCover(file);
            }
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          status={uploadStatus(coverUpload.status)}
          statusLabels={{
            loading: 'Uploading cover…',
            success: 'Cover updated',
            error: "Couldn't upload",
          }}
          onStatusSettled={() => coverUpload.reset()}
          onClick={() => coverRef.current?.click()}
        >
          Upload cover
        </Button>
        <p className="mt-2 text-xs text-muted">JPEG, PNG or WebP up to 5 MB.</p>
        {coverProblem ? (
          <InlineAlert tone="error" className="mt-3">
            {coverProblem}
          </InlineAlert>
        ) : null}
      </div>
    </div>
  );
}

export default MediaUpload;
