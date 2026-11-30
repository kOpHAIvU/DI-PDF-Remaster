import { WebViewerInstance } from '@pdftron/webviewer';

export interface RgbaColor {
  R: number;
  G: number;
  B: number;
  A: number;
}

/** First entry (A: 0) renders as the "no color" swatch. */
export const COLORS: RgbaColor[] = [
  { R: 0, G: 0, B: 0, A: 0 },
  { R: 0, G: 0, B: 0, A: 1 },
  { R: 229, G: 57, B: 53, A: 1 },
  { R: 66, G: 133, B: 244, A: 1 },
  { R: 77, G: 182, B: 172, A: 1 },
  { R: 255, G: 235, B: 59, A: 1 },
  { R: 209, G: 236, B: 241, A: 1 },
  { R: 255, G: 255, B: 255, A: 1 },
];

export const OPAQUE_COLORS = COLORS.filter((color) => color.A !== 0);

export const FONT_FAMILIES = [
  'Helvetica',
  'Arimo',
  'Caladea',
  'Carlito',
  'Cousine',
  'Liberation Serif',
  'Open Sans',
  'Roboto',
  'Roboto Mono',
  'Tinos',
] as const;

export const MAX_FONT_SIZE = 512;

export const toPDFColor = (instance: WebViewerInstance | null, color: RgbaColor) =>
  instance ? new instance.Core.Annotations.Color(color.R, color.G, color.B, color.A) : undefined;

export const toPlainColorObject = (color?: Partial<RgbaColor> | null): RgbaColor => ({
  R: color?.R ?? 0,
  G: color?.G ?? 0,
  B: color?.B ?? 0,
  A: color?.A ?? 1,
});

export const isSameColor = (a?: Partial<RgbaColor> | null, b?: Partial<RgbaColor> | null) =>
  a?.R === b?.R && a?.G === b?.G && a?.B === b?.B && a?.A === b?.A;

export const toCssRgba = ({ R, G, B, A }: RgbaColor) => `rgba(${R}, ${G}, ${B}, ${A})`;

/** Percent (0–100) → WebViewer opacity (0–1, 2 decimals). */
export const toOpacity = (percent: number) => Number((percent / 100).toFixed(2));
