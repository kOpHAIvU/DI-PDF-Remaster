export const POPUP_SIZE = { width: 300, height: 200 };

export const POPUP_MARGIN = 10;

export const POPUP_OFFSET = 50;

/** How long the "Couldn't download the file" toast stays (spec 9.3). */
export const DOWNLOAD_WARNING_MS = 5000;

export const FREE_TEXT_SUBJECT = 'Free Text';

/** Autosave tick: saves only when something changed, and keeps retrying while the last save failed. */
export const AUTOSAVE_INTERVAL_MS = 10_000;

/** HTTP statuses the save status explains on its own (spec 9.1, 11.9). */
export const SAVE_ERROR_STATUS = { FORBIDDEN: 403, PAYLOAD_TOO_LARGE: 413 } as const;
