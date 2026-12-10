import { ShortcutItem } from './types';

/** Placeholder for Ctrl / ⌘ in `keys`. */
export const MOD_KEY = 'MOD';

/** Tool keys (`TOOL_KEYS` in `src/lib/pdf-engine/keymap.ts`, spec 11.2); change both together. */
export const TOOL_SHORTCUTS: readonly ShortcutItem[] = [
  { labelKey: 'shortcuts.items.select', keys: ['P'] },
  { labelKey: 'shortcuts.items.highlight', keys: ['H'] },
  { labelKey: 'shortcuts.items.underline', keys: ['U'] },
  { labelKey: 'shortcuts.items.strikeout', keys: ['K'] },
  { labelKey: 'shortcuts.items.squiggly', keys: ['G'] },
  { labelKey: 'shortcuts.items.pen', keys: ['F'] },
  { labelKey: 'shortcuts.items.eraser', keys: ['E'] },
  { labelKey: 'shortcuts.items.rectangle', keys: ['R'] },
  { labelKey: 'shortcuts.items.ellipse', keys: ['O'] },
  { labelKey: 'shortcuts.items.line', keys: ['L'] },
  { labelKey: 'shortcuts.items.arrow', keys: ['A'] },
  { labelKey: 'shortcuts.items.text', keys: ['T'] },
  { labelKey: 'shortcuts.items.note', keys: ['N'] },
  { labelKey: 'shortcuts.items.signature', keys: ['S'] },
  { labelKey: 'shortcuts.items.stamp', keys: ['Q'] },
  { labelKey: 'shortcuts.items.imageStamp', keys: ['I'] },
];

export const DOCUMENT_SHORTCUTS: readonly ShortcutItem[] = [
  { labelKey: 'shortcuts.items.zoomIn', keys: [MOD_KEY, '+'] },
  { labelKey: 'shortcuts.items.zoomOut', keys: [MOD_KEY, '−'] },
  { labelKey: 'shortcuts.items.save', keys: [MOD_KEY, 'S'], editOnly: true },
  { labelKey: 'shortcuts.items.undo', keys: [MOD_KEY, 'Z'], editOnly: true },
  { labelKey: 'shortcuts.items.redo', keys: [MOD_KEY, 'Y'], editOnly: true },
  { labelKey: 'shortcuts.items.delete', keys: ['Del'], editOnly: true },
  { labelKey: 'shortcuts.items.duplicate', keys: [MOD_KEY, 'D'], editOnly: true },
  { labelKey: 'shortcuts.items.copy', keys: [MOD_KEY, 'C'] },
  { labelKey: 'shortcuts.items.paste', keys: [MOD_KEY, 'V'], editOnly: true },
  { labelKey: 'shortcuts.items.review', keys: ['C'] },
  { labelKey: 'shortcuts.items.cancel', keys: ['Esc'] },
  { labelKey: 'shortcuts.items.showShortcuts', keys: ['?'] },
];
