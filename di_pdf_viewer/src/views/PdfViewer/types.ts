/** Spec 9.1: what the header's save status line shows. */
export type SaveState = 'saved' | 'unsaved' | 'saving' | 'failed';

/**
 * Why the last save failed: `network` (or any other error) keeps retrying, `tooLarge` (413) keeps retrying with its
 * own message, `noAccess` (403) stops autosave until the page is reloaded.
 */
export type SaveFailure = 'network' | 'tooLarge' | 'noAccess';

export interface SaveStatusValue {
  state: SaveState;
  failure: SaveFailure | null;
}

/** `fitWidth` / `fitPage` follow the window; `null` is a fixed zoom level. */
export type FitMode = 'fitWidth' | 'fitPage';
