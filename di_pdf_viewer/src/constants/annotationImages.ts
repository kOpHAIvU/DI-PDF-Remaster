/** Longest side an image is stored at (spec 11.9: downsized before upload). */
export const MAX_IMAGE_SIDE_PX = 600;

/** Largest image a stamp or signature upload may be (spec 11.7, 11.8: "up to 1 MB"). The API allows 2 MB. */
export const MAX_IMAGE_UPLOAD_BYTES = 1_000_000;

export const IMAGE_TYPES = ['image/png', 'image/jpeg'];

/** Placed widths, in PDF points. A signature is 200 × 75 pt (spec 11.7); the height follows the image. */
export const SIGNATURE_WIDTH_PT = 200;
export const STAMP_WIDTH_PT = 150;
export const MARK_WIDTH_PT = 28;
export const IMAGE_STAMP_WIDTH_PT = 200;

/** Saved signatures kept per user in this browser (spec 11.7). */
export const MAX_SAVED_SIGNATURES = 4;
export const SIGNATURES_STORAGE_KEY = 'di-pdf:signatures:';

/** Preset stamps (spec 11.8): their text is document content, in English, uppercase. */
export const STAMP_PRESETS = [
  { id: 'approved', text: 'APPROVED', color: '#2e7d32' },
  { id: 'reviewed', text: 'REVIEWED', color: '#1565c0' },
  { id: 'draft', text: 'DRAFT', color: '#616161' },
  { id: 'rejected', text: 'REJECTED', color: '#c62828' },
  { id: 'confidential', text: 'CONFIDENTIAL', color: '#c62828' },
] as const;

/**
 * The date stamp (plan 4.2). Its text is document content: a fixed English `DD MMM YYYY` format, so every language
 * produces the same stamp.
 */
export const DATE_STAMP_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const DATE_STAMP_SEPARATOR = ' · ';
export const DATE_STAMP = { id: 'date', text: 'DATE', color: '#1565c0' } as const;

/** The check and cross marks, placed small. */
export const MARK_PRESETS = [
  { id: 'check', glyph: '✓', color: '#2e7d32', labelKey: 'annotation.stamp.check' },
  { id: 'cross', glyph: '✗', color: '#c62828', labelKey: 'annotation.stamp.cross' },
] as const;

/** Handwriting-style fonts for typed signatures (spec 11.7), with fallbacks that exist on most systems. */
export const SIGNATURE_FONTS = [
  '"Segoe Script", "Brush Script MT", cursive',
  '"Lucida Handwriting", "Apple Chancery", cursive',
  '"Brush Script MT", "Snell Roundhand", cursive',
];

export const SIGNATURE_INKS = ['#000000', '#1a3d8f'];

export const SIGNATURE_INK_SWATCHES = [
  { value: SIGNATURE_INKS[0], labelKey: 'annotation.colors.black' },
  { value: SIGNATURE_INKS[1], labelKey: 'annotation.colors.blue' },
];
