import { useState } from 'react';
import { Icon } from '@/shared/components';
import { cn, safeHttpUrl } from '@/shared/utils';

interface CourseCoverProps {
  /** `CourseDto.coverImageUrl`; anything that is not http(s) is ignored. */
  src: string | null;
  /** `thumb` for list rows (falls back to the course icon), `banner` for the course page (renders nothing without an image). */
  variant: 'thumb' | 'banner';
  className?: string;
}

/** Course cover image with a safe URL, lazy loading and a quiet fallback if the image fails to load. */
export function CourseCover({ src, variant, className }: CourseCoverProps) {
  const safeSrc = safeHttpUrl(src);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const usable = safeSrc !== null && failedSrc !== safeSrc;

  if (variant === 'banner') {
    if (!usable) return null;
    return (
      <img
        src={safeSrc}
        alt=""
        width={1280}
        height={480}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailedSrc(safeSrc)}
        className={cn(
          'enter-scale aspect-[8/3] w-full rounded-xl border border-paper-line object-cover shadow-xs',
          className,
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        'relative flex aspect-video h-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-paper-line bg-pearl-200 sm:h-14',
        className,
      )}
    >
      {usable ? (
        <img
          src={safeSrc}
          alt=""
          width={112}
          height={63}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(safeSrc)}
          className="size-full object-cover"
        />
      ) : (
        <Icon name="course" size={22} className="text-muted-foreground" />
      )}
    </span>
  );
}
