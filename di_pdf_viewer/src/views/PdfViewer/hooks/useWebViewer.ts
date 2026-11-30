import WebViewer, { Core, WebViewerInstance } from '@pdftron/webviewer';
import { MutableRefObject, RefObject, useCallback, useEffect, useRef, useState } from 'react';

import { ENV } from '~/config/env';
import { PAN_TOOL } from '~/constants/annotationTools';
import { THEMES } from '~/constants/theme';
import { useTheme } from '~/contexts/ThemeContext';

/** WebViewer keyboard shortcuts we keep; everything else is turned off. */
const ALLOWED_HOTKEYS = new Set(['p', 'ctrl+z', 'escape', 'ctrl+y', 'f', 't', 'o', 'r', 'a', 'l']);

const HIDDEN_ELEMENTS = [
  'annotationPopup',
  'annotationStylePopup',
  'contextMenuPopup',
  'stylePanel',
  'annotationCommentButton',
  'annotationStyleEditButton',
  'linkButton',
  'annotationDeleteButton',
];

interface UseWebViewerOptions {
  viewerRef: RefObject<HTMLDivElement | null>;
  file: { blob: Blob; fileName: string } | null;
  readOnly: boolean;
  /** Skip change notifications while remote/initial annotations are being imported. */
  isImportingRef: MutableRefObject<boolean>;
  /** Called with the full XFDF after a local add/modify/delete. */
  onLocalChange: (xfdf: string) => void;
}

/** Mounts Apryse WebViewer once the PDF bytes are available and wires its events to React state. */
export function useWebViewer({ viewerRef, file, readOnly, isImportingRef, onLocalChange }: UseWebViewerOptions) {
  const [instance, setInstance] = useState<WebViewerInstance | null>(null);
  const [isDocumentLoaded, setIsDocumentLoaded] = useState(false);
  const [selectedAnnot, setSelectedAnnot] = useState<Core.Annotations.Annotation | null>(null);
  const initialized = useRef(false);
  const onLocalChangeRef = useRef(onLocalChange);
  onLocalChangeRef.current = onLocalChange;

  useEffect(() => {
    if (!viewerRef.current || !file || initialized.current) return;
    initialized.current = true;

    void WebViewer(
      {
        path: '/lib/webviewer',
        licenseKey: ENV.LICENSE_KEY,
        disabledElements: ['annotationPopup', 'annotationStylePopup', 'contextMenuPopup'],
      },
      viewerRef.current,
    ).then((viewer) => {
      const { documentViewer, annotationManager } = viewer.Core;

      viewer.UI.setToolMode(PAN_TOOL);
      viewer.UI.loadDocument(file.blob, { filename: file.fileName });

      (Object.values(viewer.UI.hotkeys.Keys) as string[])
        .filter((key) => !ALLOWED_HOTKEYS.has(key))
        .forEach((key) => viewer.UI.hotkeys.off(key));

      documentViewer.addEventListener('documentLoaded', () => {
        viewer.UI.setLayoutMode(viewer.UI.LayoutMode.Single);
        setIsDocumentLoaded(true);
      });

      annotationManager.addEventListener('annotationSelected', (annotations, action) => {
        if (action === 'selected' && annotations.length > 0) setSelectedAnnot(annotations[0]);
        else if (action === 'deselected') setSelectedAnnot(null);
      });

      annotationManager.addEventListener('annotationChanged', async (_annotations, action) => {
        if (isImportingRef.current) return;
        if (action === 'add' || action === 'modify' || action === 'delete') {
          onLocalChangeRef.current(await annotationManager.exportAnnotations());
        }
      });

      if (readOnly) annotationManager.enableReadOnlyMode();

      viewer.UI.disableElements(HIDDEN_ELEMENTS);
      viewer.UI.setModularHeaders([new viewer.UI.Components.ModularHeader({ dataElement: 'header', items: [] })]);

      setInstance(viewer);
    });
  }, [viewerRef, file, readOnly, isImportingRef]);

  // WebViewer's own UI (page area, scrollbars, built-in panels) follows the app theme.
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!instance) return;
    instance.UI.setTheme(resolvedTheme === THEMES.DARK ? instance.UI.Theme.DARK : instance.UI.Theme.LIGHT);
  }, [instance, resolvedTheme]);

  const clearSelection = useCallback(() => setSelectedAnnot(null), []);

  return { instance, isDocumentLoaded, selectedAnnot, clearSelection };
}
