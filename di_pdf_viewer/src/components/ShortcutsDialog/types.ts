export interface ShortcutsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Owner / Edit: shows the tool keys and the editing keys (save, undo, redo). */
  canEdit: boolean;
}

/** `MOD` is replaced by `Ctrl`, or `⌘` on a Mac, when shown. */
export interface ShortcutItem {
  labelKey: string;
  keys: readonly string[];
  /** Only shown to Owner / Edit. */
  editOnly?: boolean;
}
