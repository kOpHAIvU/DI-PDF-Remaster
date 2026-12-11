import type { AnnotationKind, ToolId } from '~/lib/pdf-engine';

/** How long the "Couldn't download the file" toast stays (spec 9.3). */
export const DOWNLOAD_WARNING_MS = 5000;

/** Autosave tick: saves only when something changed, and keeps retrying while the last save failed. */
export const AUTOSAVE_INTERVAL_MS = 10_000;

/** HTTP statuses the save status explains on its own (spec 9.1, 11.9). */
export const SAVE_ERROR_STATUS = { FORBIDDEN: 403, PAYLOAD_TOO_LARGE: 413 } as const;

export const SOCKET_EVENTS = {
  JOIN: 'joinPdfRoom',
  /** Sent by the server after a saved batch (`di_pdf_backend` `ANNOTATIONS_CHANGED_EVENT`). */
  CHANGED: 'annotations:changed',
  /** A save or restore added to the file's history (`di_pdf_backend` `HISTORY_CHANGED_EVENT`). */
  HISTORY_CHANGED: 'history:changed',
  /** The owner moved the file to Trash (`di_pdf_backend` `FILE_TRASHED_EVENT`). */
  TRASHED: 'fileTrashed',
  /** Emitted by NestJS when a handler throws `WsException`. */
  EXCEPTION: 'exception',
} as const;

/** Zoom bar presets, in percent (spec 6.3). */
export const ZOOM_LEVELS = [50, 75, 90, 100, 125, 150, 200];
export const MIN_ZOOM = ZOOM_LEVELS[0];
export const MAX_ZOOM = ZOOM_LEVELS[ZOOM_LEVELS.length - 1];

/** A touch held this long opens the action sheet (spec 7.5); moving more than `LONG_PRESS_SLOP_PX` cancels it. */
export const LONG_PRESS_MS = 500;
export const LONG_PRESS_SLOP_PX = 10;

/** How long the "Annotation deleted" toast with Undo stays (spec 9.4). */
export const DELETE_UNDO_MS = 5000;

/** How long a new annotation keeps the style editor from opening when the engine selects it (spec 8.1). */
export const CREATED_SELECT_WINDOW_MS = 1000;

/** i18n key of each annotation kind's name: the style editor's title and the sheet's title (spec 7.5, 8.2). */
export const KIND_LABEL_KEYS: Record<AnnotationKind, string> = {
  rectangle: 'annotation.shapes.rectangle',
  ellipse: 'annotation.shapes.ellipse',
  polygon: 'annotation.shapes.polygon',
  line: 'annotation.shapes.line',
  arrow: 'annotation.shapes.arrow',
  text: 'annotation.text',
  highlight: 'annotation.markups.highlight',
  underline: 'annotation.markups.underline',
  strikeout: 'annotation.markups.strikeout',
  squiggly: 'annotation.markups.squiggly',
  ink: 'viewer.tools.draw',
  note: 'viewer.tools.note',
  image: 'viewer.tools.stamp',
  other: 'viewer.menu.label',
};

/** `?page=N`: how often and how many times to wait for the page count after the engine is ready. */
export const INITIAL_PAGE_RETRY_MS = 200;
export const INITIAL_PAGE_TRIES = 15;

/** Tools that mark document text: on a page without text they can do nothing (known issue 14). */
export const MARKUP_TOOL_IDS: ReadonlySet<ToolId> = new Set<ToolId>([
  'highlight',
  'underline',
  'strikeout',
  'squiggly',
]);

/** Annotation kinds whose text is the document's, under the markup: their menu offers Copy text. */
export const MARKUP_KINDS: ReadonlySet<AnnotationKind> = new Set<AnnotationKind>([
  'highlight',
  'underline',
  'strikeout',
  'squiggly',
]);

/** How long the "Version restored" toast offers Undo. */
export const RESTORE_UNDO_MS = 8000;
