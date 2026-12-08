import type { ToolId } from '~/lib/pdf-engine';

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

/** Saves what changed since the last save. Throws `ApiError` like any request. */
export type SaveChanges = (options?: { keepalive?: boolean }) => Promise<void>;

export interface ViewerShortcutHandlers {
  /** Ctrl / ⌘ S; omitted for View / Guest, who then get the browser's own "save page". */
  onSave?: () => void;
  /** "?" (Shift + /) outside text fields. */
  onShowShortcuts: () => void;
  /** Editors only, from here down. */
  onTool?: (tool: ToolId) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  /** Delete / Backspace: removes the selection (spec 10). */
  onDelete?: () => void;
  /** Esc: clears the selection, then goes back to Select. */
  onEscape?: () => void;
}
