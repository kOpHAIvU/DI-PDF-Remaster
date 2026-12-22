import { useEffect, useState } from 'react';

import { renderPdfThumbnail } from '~/utils/thumbnail';

export function useFirstPagePreview(blob: Blob | undefined, enabled: boolean) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blob || !enabled || url) return undefined;
    let cancelled = false;
    renderPdfThumbnail(blob)
      .then((thumbnail) => {
        if (!cancelled && thumbnail) setUrl(URL.createObjectURL(thumbnail));
      })
      .catch((error: unknown) => console.warn('Preview failed:', error));
    return () => {
      cancelled = true;
    };
  }, [blob, enabled, url]);

  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  return url;
}
