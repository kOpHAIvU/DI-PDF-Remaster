/** A palette swatch: a CSS hex colour, or `null` for "no colour". */
export interface Swatch {
  value: string | null;
  /** i18n key of its accessible name (spec 10). */
  labelKey: string;
}

/** First entry renders as the "no colour" swatch. */
export const COLORS: Swatch[] = [
  { value: null, labelKey: 'annotation.colors.none' },
  { value: '#000000', labelKey: 'annotation.colors.black' },
  { value: '#e53935', labelKey: 'annotation.colors.red' },
  { value: '#4285f4', labelKey: 'annotation.colors.blue' },
  { value: '#4db6ac', labelKey: 'annotation.colors.teal' },
  { value: '#ffeb3b', labelKey: 'annotation.colors.yellow' },
  { value: '#d1ecf1', labelKey: 'annotation.colors.lightBlue' },
  { value: '#ffffff', labelKey: 'annotation.colors.white' },
];

export const OPAQUE_COLORS = COLORS.filter((color) => color.value !== null);

/** The standard PDF fonts every reader has: the engine's names and what the menu shows. */
export const FONT_FAMILIES = [
  { value: 'helvetica', label: 'Helvetica' },
  { value: 'times-roman', label: 'Times' },
  { value: 'courier', label: 'Courier' },
] as const;

/** Font size presets, in points (spec 10); any size from 1 to `MAX_FONT_SIZE` can be typed. */
export const FONT_SIZE_PRESETS = [8, 10, 12, 14, 16, 18, 24, 32, 48, 72];
export const MAX_FONT_SIZE = 512;

export const isSameColor = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? null)?.toLowerCase() === (b ?? null)?.toLowerCase();

/** Engine opacity (0–1) → percent (0–100). */
export const toPercent = (opacity: number | undefined) => Math.round((opacity ?? 1) * 100);

/** Percent (0–100) → engine opacity (0–1, 2 decimals). */
export const toOpacity = (percent: number) => Number((percent / 100).toFixed(2));
