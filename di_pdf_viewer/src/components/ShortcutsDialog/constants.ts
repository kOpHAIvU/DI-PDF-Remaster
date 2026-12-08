import { ShortcutItem } from './types';

/** Placeholder for Ctrl / ⌘ in `keys`. */
export const MOD_KEY = 'MOD';

/**
 * Tool keys that work today (`TOOL_KEYS` in `src/lib/pdf-engine/keymap.ts`). Spec 6.5 lists more (H, U, K, G, F, E,
 * N, S, Q, I); add each one to both when its tool ships.
 */
export const TOOL_SHORTCUTS: readonly ShortcutItem[] = [
  { labelKey: 'shortcuts.items.select', keys: ['P'] },
  { labelKey: 'shortcuts.items.rectangle', keys: ['R'] },
  { labelKey: 'shortcuts.items.ellipse', keys: ['O'] },
  { labelKey: 'shortcuts.items.line', keys: ['L'] },
  { labelKey: 'shortcuts.items.arrow', keys: ['A'] },
  { labelKey: 'shortcuts.items.text', keys: ['T'] },
];

/** Delete and Shift F10 (spec 6.5) join this list with the right-click menu PR. */
export const DOCUMENT_SHORTCUTS: readonly ShortcutItem[] = [
  { labelKey: 'shortcuts.items.zoomIn', keys: [MOD_KEY, '+'] },
  { labelKey: 'shortcuts.items.zoomOut', keys: [MOD_KEY, '−'] },
  { labelKey: 'shortcuts.items.save', keys: [MOD_KEY, 'S'], editOnly: true },
  { labelKey: 'shortcuts.items.undo', keys: [MOD_KEY, 'Z'], editOnly: true },
  { labelKey: 'shortcuts.items.redo', keys: [MOD_KEY, 'Y'], editOnly: true },
  { labelKey: 'shortcuts.items.cancel', keys: ['Esc'] },
  { labelKey: 'shortcuts.items.showShortcuts', keys: ['?'] },
];
