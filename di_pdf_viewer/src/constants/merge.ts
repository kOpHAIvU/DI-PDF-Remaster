/** Merge PDF limits (docs/design/merge-pdf-spec.md section 3); the backend's `pdf-files.constants.ts` has the same. */
export const MERGE_MIN_FILES = 2;
export const MERGE_MAX_FILES = 10;
export const MERGE_MAX_PAGES = 500;

/** How many Recent files "From your documents" lists to pick from. */
export const MERGE_PICKER_LIMIT = 50;

/** A stable empty start for the Merge dialog (so it doesn't reset on every render). */
export const NO_MERGE_FILES: never[] = [];
