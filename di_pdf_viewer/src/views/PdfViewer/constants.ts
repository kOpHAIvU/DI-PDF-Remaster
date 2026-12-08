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
  /** Emitted by NestJS when a handler throws `WsException`. */
  EXCEPTION: 'exception',
} as const;

/** Zoom bar presets, in percent (spec 6.3). */
export const ZOOM_LEVELS = [50, 75, 90, 100, 125, 150, 200];
export const MIN_ZOOM = ZOOM_LEVELS[0];
export const MAX_ZOOM = ZOOM_LEVELS[ZOOM_LEVELS.length - 1];
