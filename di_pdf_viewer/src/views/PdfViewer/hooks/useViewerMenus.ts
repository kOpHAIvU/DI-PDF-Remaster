import { RefObject } from 'react';

import type { AnnotationInfo, PdfEngine, Point } from '~/lib/pdf-engine';

import { useAnnotationActions } from './useAnnotationActions';
import { useMenuItems } from './useMenuItems';
import { useStyleEditor } from './useStyleEditor';
import { useViewerContextMenu } from './useViewerContextMenu';

/** Annotation actions, the style editor, and the right-click menu / long-press sheet, wired together. */
export function useViewerMenus({
  engine,
  viewerRef,
  canEdit,
  selection,
  onZoomIn,
  onZoomOut,
  onDownload,
  onAddSignature,
}: {
  engine: PdfEngine | null;
  viewerRef: RefObject<HTMLElement | null>;
  canEdit: boolean;
  selection: AnnotationInfo[];
  onZoomIn: () => void;
  onZoomOut: () => void;
  onDownload: () => void;
  onAddSignature: (page: number, point: Point) => void;
}) {
  const actions = useAnnotationActions(engine);
  const editor = useStyleEditor(engine, selection);
  const { menu, close } = useViewerContextMenu({
    engine,
    containerRef: viewerRef,
    canEdit,
    selectQuietly: editor.selectQuietly,
    onOpen: editor.hide,
  });
  const items = useMenuItems(menu, {
    canEdit,
    actions,
    onEditStyle: editor.open,
    onAddNote: (page, point) => void engine?.createNote(page, point),
    onAddSignature,
    onTool: (tool) => engine?.setTool(tool),
    onZoomIn,
    onZoomOut,
    onDownload,
    hasTextSelection: !!menu && !!engine?.hasTextSelection(),
  });
  // A just-placed note is selected before the engine names it, so the selection list can trail the editor's id.
  const editing =
    (editor.editorId && (selection.find((item) => item.id === editor.editorId) ?? engine?.get(editor.editorId))) ||
    null;

  return { actions, editor, editing, menu, items, closeMenu: close };
}
