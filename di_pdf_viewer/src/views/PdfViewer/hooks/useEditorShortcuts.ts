import type { AnnotationInfo, PdfEngine } from '~/lib/pdf-engine';

import { AnnotationActions } from './useAnnotationActions';
import { useViewerShortcuts } from './useViewerShortcuts';

/**
 * The viewer's keys, bound to the engine: editors get tools, undo / redo, Delete (with the Undo toast), duplicate, copy
 * and paste; everyone gets "?", Esc (clears the selection first, then leaves the tool) and copying selected text.
 */
export function useEditorShortcuts({
  engine,
  canEdit,
  selection,
  actions,
  onSave,
  onShowShortcuts,
  onToggleReview,
}: {
  engine: PdfEngine | null;
  canEdit: boolean;
  selection: AnnotationInfo[];
  actions: AnnotationActions;
  onSave: () => void;
  onShowShortcuts: () => void;
  onToggleReview: () => void;
}) {
  const editor = canEdit ? engine : null;
  const ids = selection.map((item) => item.id);

  useViewerShortcuts({
    onSave: canEdit ? onSave : undefined,
    onShowShortcuts,
    onToggleReview,
    onTool: editor ? (tool) => editor.setTool(tool) : undefined,
    onUndo: editor ? () => editor.undo() : undefined,
    onRedo: editor ? () => editor.redo() : undefined,
    onDelete: editor && selection.length > 0 ? () => actions.remove(ids) : undefined,
    onEscape: engine ? () => (selection.length > 0 ? engine.clearSelection() : engine.setTool('select')) : undefined,
    onDuplicate: () => {
      if (!editor || ids.length === 0) return false;
      actions.duplicate(ids);
      return true;
    },
    // Annotations first (editors); otherwise the selected document text (everyone).
    onCopy: () => {
      if (editor && ids.length > 0) {
        actions.copy(ids);
        return true;
      }
      if (!engine?.hasTextSelection()) return false;
      void actions.copyText();
      return true;
    },
    onPaste: () => {
      if (!editor || !actions.canPaste()) return false;
      actions.paste();
      return true;
    },
  });
}
