import { loadPdfJs } from './file';

/** Width the first page is rendered at, in CSS pixels. */
export const THUMBNAIL_WIDTH = 480;
export const THUMBNAIL_QUALITY = 0.8;
/** The server refuses larger previews; mirrors `MAX_THUMBNAIL_SIZE_BYTES` in the backend. */
export const MAX_THUMBNAIL_SIZE = 100_000;

const WEBP = 'image/webp';
const JPEG = 'image/jpeg';

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/** File name sent with a preview, so the server sees the right extension. */
export const thumbnailFileName = (thumbnail: Blob) => (thumbnail.type === WEBP ? 'thumbnail.webp' : 'thumbnail.jpg');

/**
 * Renders page 1 of a PDF, 480 px wide, to a WebP (JPEG where the browser can't encode WebP), quality 0.8.
 * Annotations are not included. Returns `null` instead of throwing, so a failed preview never stops an upload: the
 * Dashboard then shows the fallback icon.
 */
export async function renderPdfThumbnail(pdf: Blob): Promise<Blob | null> {
  try {
    const pdfjsLib = await loadPdfJs();
    const document = await pdfjsLib.getDocument({ data: await pdf.arrayBuffer() }).promise;
    try {
      const page = await document.getPage(1);
      const unscaled = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: THUMBNAIL_WIDTH / unscaled.width });

      const canvas = window.document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) return null;
      // PDFs without a background would otherwise be transparent, which JPEG turns black.
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: context, viewport }).promise;

      let blob = await toBlob(canvas, WEBP, THUMBNAIL_QUALITY);
      // Browsers that can't encode WebP silently return a PNG instead.
      if (!blob || blob.type !== WEBP) blob = await toBlob(canvas, JPEG, THUMBNAIL_QUALITY);
      return blob && blob.size <= MAX_THUMBNAIL_SIZE ? blob : null;
    } finally {
      void document.destroy();
    }
  } catch (error) {
    console.warn('Could not render the first-page preview:', error);
    return null;
  }
}
