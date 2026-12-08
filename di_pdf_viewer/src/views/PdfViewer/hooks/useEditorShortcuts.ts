import type { AnnotationInfo, PdfEngine } from '~/lib/pdf-engine';

import { useViewerShortcuts } from './useViewerShortcuts';

/**
 * The viewer's keys, bound to the engine: editors get tools, undo / redo and Delete; everyone gets Save (editors),
 * "?" and Esc (clears the selection first, then leaves the tool).
 */
export function useEditorShortcuts({
  engine,
  canEdit,
  selection,
  onSave,
  onShowShortcuts,
}: {
  engine: PdfEngine | null;
  canEdit: boolean;
  selection: AnnotationInfo[];
  onSave: () => void;
  onShowShortcuts: () => void;
}) {
  const editor = canEdit ? engine : null;

  useViewerShortcuts({
    onSave: canEdit ? onSave : undefined,
    onShowShortcuts,
    onTool: editor ? (tool) => editor.setTool(tool) : undefined,
    onUndo: editor ? () => editor.undo() : undefined,
    onRedo: editor ? () => editor.redo() : undefined,
    onDelete: editor && selection.length > 0 ? () => void editor.remove(selection.map((item) => item.id)) : undefined,
    onEscape: engine ? () => (selection.length > 0 ? engine.clearSelection() : engine.setTool('select')) : undefined,
  });
}
