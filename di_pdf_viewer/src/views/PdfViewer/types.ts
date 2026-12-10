import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';

import type { AnnotationInfo, Point, ToolId } from '~/lib/pdf-engine';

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
  /** C: opens or closes the Review panel (plan 5.4). Everyone. */
  onToggleReview?: () => void;
  /** Esc: clears the selection, then goes back to Select. */
  onEscape?: () => void;
  /** Ctrl / ⌘ D, C, V (spec 7.2, 7.3). Each answers whether it handled the key; if not, the browser's own runs. */
  onDuplicate?: () => boolean;
  onCopy?: () => boolean;
  onPaste?: () => boolean;
}

/** What a right-click or long-press hit: an annotation, or a point on a page (1-based page, page coordinates). */
export type MenuTarget =
  { kind: 'annotation'; annotation: AnnotationInfo } | { kind: 'page'; page: number; point: Point };

export interface MenuState {
  target: MenuTarget;
  /** Window coordinates of the pointer. */
  x: number;
  y: number;
  /** A long-press on a phone shows the bottom sheet instead of the menu. */
  sheet: boolean;
}

/** One row of the annotation or page menu; the desktop menu and the phone sheet render the same list. */
export interface MenuItem {
  key: string;
  label: string;
  icon: IconDefinition;
  shortcut?: string;
  disabled?: boolean;
  destructive?: boolean;
  /** Draws a separator above this row. */
  separated?: boolean;
  onSelect?: () => void;
  /** A submenu (desktop) or extra rows (sheet). */
  children?: MenuItem[];
}
