import { faFilePdf } from '@fortawesome/free-solid-svg-icons';
import { cn, Icon } from '@vulh/dsys';
import { useState } from 'react';

import { DocumentPreviewProps } from './types';

/**
 * First-page image of a file, or a file icon on `bg-muted` when there is none or it fails to load.
 * Decorative (`alt=""`): the file name is always shown next to it.
 */
export function DocumentPreview({ src, variant, className }: DocumentPreviewProps) {
  // Remember which URL failed, so a new URL (after a reload) gets a fresh try.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = !!src && failedSrc !== src;
  const isCard = variant === 'card';

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden bg-muted',
        isCard ? 'h-32 w-full sm:h-43' : 'h-11 w-8 rounded-sm border',
        className,
      )}
    >
      {showImage ? (
        // Short-lived presigned S3 URLs: next/image would cache and re-host them for no gain.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedSrc(src)}
          className={cn(
            'max-h-full max-w-full object-contain',
            isCard && 'h-[calc(100%-1.5rem)] w-auto rounded-xs bg-white shadow-sm',
          )}
        />
      ) : (
        <Icon icon={faFilePdf} size="sm" className={cn('text-muted-foreground/60', isCard && 'size-9')} />
      )}
    </div>
  );
}
