import { RefObject } from 'react';

import type { AnnotationInfo, PdfEngine } from '~/lib/pdf-engine';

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
}: {
  engine: PdfEngine | null;
  viewerRef: RefObject<HTMLElement | null>;
  canEdit: boolean;
  selection: AnnotationInfo[];
  onZoomIn: () => void;
  onZoomOut: () => void;
  onDownload: () => void;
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
    onTool: (tool) => engine?.setTool(tool),
    onZoomIn,
    onZoomOut,
    onDownload,
    hasTextSelection: !!menu && !!engine?.hasTextSelection(),
  });
  const editing = (editor.editorId && selection.find((item) => item.id === editor.editorId)) || null;

  return { actions, editor, editing, menu, items, closeMenu: close };
}
