import {
  DATE_STAMP_MONTHS,
  IMAGE_TYPES,
  MAX_IMAGE_SIDE_PX,
  MAX_IMAGE_UPLOAD_BYTES,
} from '~/constants/annotationImages';
import type { PlacedImage } from '~/lib/pdf-engine';

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Image could not be read'));
    image.src = src;
  });

const toPngBytes = (canvas: HTMLCanvasElement) =>
  new Promise<Uint8Array>((resolve, reject) =>
    canvas.toBlob(async (blob) => {
      if (!blob) reject(new Error('Image could not be encoded'));
      else resolve(new Uint8Array(await blob.arrayBuffer()));
    }, 'image/png'),
  );

/** Draws `source` scaled down to at most `MAX_IMAGE_SIDE_PX` on its long side. */
function downsized(source: CanvasImageSource, width: number, height: number) {
  const scale = Math.min(1, MAX_IMAGE_SIDE_PX / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext('2d')?.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** A canvas as an image to place, downsized, `widthPt` wide on the page. */
export async function canvasToPlacedImage(canvas: HTMLCanvasElement, name: string, widthPt: number) {
  const small = downsized(canvas, canvas.width, canvas.height);
  const image: PlacedImage = {
    bytes: await toPngBytes(small),
    width: widthPt,
    pixelWidth: small.width,
    pixelHeight: small.height,
    name,
  };
  return image;
}

/** A data URL (a saved signature) as an image to place. */
export async function dataUrlToPlacedImage(dataUrl: string, name: string, widthPt: number) {
  const image = await loadImage(dataUrl);
  return canvasToPlacedImage(downsized(image, image.naturalWidth, image.naturalHeight), name, widthPt);
}

/** True for a PNG or JPEG within the upload limit. */
export const isAcceptedImage = (file: File) => IMAGE_TYPES.includes(file.type) && file.size <= MAX_IMAGE_UPLOAD_BYTES;

/** An uploaded file as a data URL, downsized and re-encoded as PNG (the background is kept as is). */
export async function fileToDataUrl(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    return downsized(image, image.naturalWidth, image.naturalHeight).toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The smallest canvas holding everything drawn on `canvas` (transparent pixels around it are cut), with a margin. */
export function trimCanvas(canvas: HTMLCanvasElement, margin = 8) {
  const context = canvas.getContext('2d');
  if (!context) return null;
  const { width, height } = canvas;
  const { data } = context.getImageData(0, 0, width, height);
  let [top, left, right, bottom] = [height, width, -1, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] === 0) continue;
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      left = Math.min(left, x);
      right = Math.max(right, x);
    }
  }
  if (right < 0) return null;
  const out = document.createElement('canvas');
  out.width = right - left + 1 + margin * 2;
  out.height = bottom - top + 1 + margin * 2;
  out
    .getContext('2d')
    ?.drawImage(
      canvas,
      left,
      top,
      right - left + 1,
      bottom - top + 1,
      margin,
      margin,
      right - left + 1,
      bottom - top + 1,
    );
  return out;
}

/** Today as a stamp writes it: `10 DEC 2026`, the same in every language. */
export const formatStampDate = (date: Date) =>
  `${String(date.getDate()).padStart(2, '0')} ${DATE_STAMP_MONTHS[date.getMonth()]} ${date.getFullYear()}`;

/**
 * A rendered preset stamp: bold uppercase text in a rounded border, or a single mark. `subtitle` adds a smaller second
 * line (the date stamp's name).
 */
export function renderStampCanvas(text: string, color: string, bordered: boolean, subtitle?: string) {
  const fontSize = bordered ? 56 : 96;
  const subSize = Math.round(fontSize * 0.55);
  const font = `bold ${fontSize}px Helvetica, Arial, sans-serif`;
  const subFont = `${subSize}px Helvetica, Arial, sans-serif`;
  const measure = document.createElement('canvas').getContext('2d');
  const widthOf = (line: string, lineFont: string, size: number) => {
    if (!measure) return size * line.length * 0.6;
    measure.font = lineFont;
    return measure.measureText(line).width;
  };
  const textWidth = Math.max(widthOf(text, font, fontSize), subtitle ? widthOf(subtitle, subFont, subSize) : 0);
  const pad = bordered ? 28 : 8;
  const lineHeight = fontSize * 1.2;
  const subHeight = subtitle ? subSize * 1.3 : 0;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(textWidth + pad * 2);
  canvas.height = Math.ceil(lineHeight + subHeight + pad * 2);
  const context = canvas.getContext('2d');
  if (!context) return canvas;
  context.fillStyle = color;
  context.strokeStyle = color;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  if (bordered) {
    context.lineWidth = 8;
    context.beginPath();
    context.roundRect(4, 4, canvas.width - 8, canvas.height - 8, 16);
    context.stroke();
  }
  context.font = font;
  context.fillText(text, canvas.width / 2, pad + lineHeight / 2 + 2);
  if (subtitle) {
    context.font = subFont;
    context.fillText(subtitle, canvas.width / 2, pad + lineHeight + subHeight / 2);
  }
  return canvas;
}

/** Typed signature text drawn in `font` and `color` on a transparent canvas, trimmed. */
export function renderTypedSignature(name: string, font: string, color: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 220;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.font = `64px ${font}`;
  context.fillStyle = color;
  context.textBaseline = 'middle';
  context.fillText(name, 20, canvas.height / 2);
  return trimCanvas(canvas);
}
