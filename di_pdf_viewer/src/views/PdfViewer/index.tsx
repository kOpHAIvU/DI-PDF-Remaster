'use client';

import { Core } from '@pdftron/webviewer';
import { useParams, useSearchParams } from 'next/navigation';
import { MouseEvent, useCallback, useEffect, useRef, useState } from 'react';

import { Loading } from '~/components/Loading';
import { NoPermission } from '~/components/NoPermission';
import { PermissionBox } from '~/components/PermissionBox';
import { OnSave } from '~/components/Popup/OnSave';
import { ShapePop } from '~/components/Popup/ShapePop';
import { ShapeAnnotation } from '~/components/Popup/ShapePop/types';
import { TextPop } from '~/components/Popup/TextPop';
import { UploadWarning } from '~/components/Popup/UploadWarning';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTimedFlag } from '~/hooks/useTimedFlag';
import { useTranslation } from '~/hooks/useTranslation';
import NotFoundLayout from '~/layout/NotFoundLayout';
import { canEditDocument, isOwner } from '~/utils/access';

import { AnnotationToolbar } from './components/AnnotationToolbar';
import { ViewerControls } from './components/ViewerControls';
import { ViewerHeader } from './components/ViewerHeader';
import { DOWNLOAD_WARNING_MS, FREE_TEXT_SUBJECT, POPUP_MARGIN, POPUP_OFFSET, POPUP_SIZE } from './constants';
import { useAnnotationAutosave } from './hooks/useAnnotationAutosave';
import { replaceAnnotations, useAnnotationCollab } from './hooks/useAnnotationCollab';
import { usePageNavigation } from './hooks/usePageNavigation';
import { usePdfDocument } from './hooks/usePdfDocument';
import { usePdfZoom } from './hooks/usePdfZoom';
import { useWebViewer } from './hooks/useWebViewer';

/** Re-exported for existing imports; the types now live in `~/services/types`. */
export type { PdfData, SharedLink, SharedUser } from '~/services/types';

/** Keeps the annotation popup inside the window. */
const clampPopupPosition = (x: number, y: number) => ({
  x: Math.max(POPUP_MARGIN, Math.min(x, window.innerWidth - POPUP_SIZE.width - POPUP_MARGIN)),
  y: Math.max(POPUP_MARGIN, Math.min(y, window.innerHeight - POPUP_SIZE.height - POPUP_MARGIN)),
});

function PdfViewer() {
  const { t } = useTranslation();
  const { goBack } = useAppNavigate();
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const shared = searchParams.get('shared');

  const viewerRef = useRef<HTMLDivElement>(null);
  const isImportingRef = useRef(false);
  const [permissionPopup, setPermissionPopup] = useState(false);
  const [popupPosition, setPopupPosition] = useState<{ x: number; y: number } | null>(null);
  const downloadWarning = useTimedFlag(DOWNLOAD_WARNING_MS);
  // On phones the annotation editor docks to the bottom edge instead of floating next to the click.
  const { isMobile } = useBreakpoint();

  const { status, pdfData, file, initialXfdf, refreshMetadata } = usePdfDocument(id, shared);
  const canEdit = canEditDocument(pdfData?.access);

  // Local edits: broadcast to collaborators and mark for autosave. Wired up after the viewer exists.
  const onLocalChange = useRef<(xfdf: string) => void>(() => undefined);
  const handleLocalChange = useCallback((xfdf: string) => onLocalChange.current(xfdf), []);

  const { instance, isDocumentLoaded, selectedAnnot, clearSelection } = useWebViewer({
    viewerRef,
    file,
    readOnly: !canEdit,
    isImportingRef,
    onLocalChange: handleLocalChange,
  });
  const annotationManager = isDocumentLoaded && instance ? instance.Core.annotationManager : null;

  const broadcast = useAnnotationCollab(id, shared, annotationManager, isImportingRef);
  const autosave = useAnnotationAutosave(id, annotationManager, canEdit);
  const zoom = usePdfZoom(instance, isDocumentLoaded, viewerRef);
  const pages = usePageNavigation(instance, isDocumentLoaded);

  onLocalChange.current = (xfdf) => {
    broadcast(xfdf);
    autosave.markDirty();
  };

  // Import the saved annotations once the document has rendered.
  useEffect(() => {
    if (annotationManager && initialXfdf) void replaceAnnotations(annotationManager, initialXfdf, isImportingRef);
  }, [annotationManager, initialXfdf]);

  useEffect(() => {
    if (permissionPopup) clearSelection();
  }, [permissionPopup, clearSelection]);

  const handleDownload = () => {
    if (!pdfData || !instance) return;
    instance.UI.downloadPdf({ filename: pdfData.fileName }).catch(() => downloadWarning.show());
  };

  const handleViewerClick = (event: MouseEvent) => setPopupPosition(clampPopupPosition(event.clientX, event.clientY));

  if (status === 'not-found') return <NotFoundLayout />;
  if (status === 'no-permission') return <NoPermission />;
  if (status === 'loading' || !pdfData) {
    return (
      <div className="box-border flex h-[calc(100vh-60px)] w-screen items-center justify-center overflow-hidden bg-background">
        <Loading />
      </div>
    );
  }

  return (
    <div className="mx-auto h-full rounded-xl bg-card shadow-xs">
      <ViewerHeader
        fileName={pdfData.fileName}
        canEdit={canEdit}
        canShare={isOwner(pdfData.access)}
        isSaving={autosave.isSaving}
        onBack={() => goBack()}
        onSave={() => void autosave.save()}
        onDownload={handleDownload}
        onShare={() => setPermissionPopup(true)}
      />

      <div className="my-2 box-border flex h-[calc(100vh-136px)] w-full items-center justify-center sm:my-4 sm:h-[calc(100vh-160px)]">
        <div className="relative flex h-full w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-xl border bg-card shadow-sm sm:w-[calc(100vw-60px)]">
          <div ref={viewerRef} className="flex-1 overflow-y-hidden" onClick={handleViewerClick} />

          <ViewerControls
            zoomLevel={zoom.zoomLevel}
            onZoomChange={zoom.setZoom}
            onZoomIn={zoom.zoomIn}
            onZoomOut={zoom.zoomOut}
            currentPage={pages.currentPage}
            totalPages={pages.totalPages}
            onGoToPage={pages.goToPage}
          />

          {canEdit && <AnnotationToolbar instance={instance} />}
        </div>
      </div>

      {permissionPopup && (
        <PermissionBox
          pdfData={pdfData}
          onClose={() => setPermissionPopup(false)}
          onSaved={() => void refreshMetadata()}
        />
      )}

      {canEdit && selectedAnnot && popupPosition && (
        <div
          className={isMobile ? 'fixed inset-x-2 bottom-2 z-1001 max-h-[60vh] overflow-y-auto' : 'fixed z-1001'}
          style={isMobile ? undefined : { top: popupPosition.y - POPUP_OFFSET, left: popupPosition.x - POPUP_OFFSET }}
        >
          {selectedAnnot.Subject === FREE_TEXT_SUBJECT ? (
            <TextPop
              key={selectedAnnot.Id}
              instance={instance}
              selectedAnnot={selectedAnnot as Core.Annotations.FreeTextAnnotation}
            />
          ) : (
            <ShapePop key={selectedAnnot.Id} instance={instance} selectedAnnot={selectedAnnot as ShapeAnnotation} />
          )}
        </div>
      )}

      {autosave.isSaving && <OnSave />}
      {downloadWarning.visible && <UploadWarning onClose={downloadWarning.hide} text={t('viewer.downloadFailed')} />}
    </div>
  );
}

export default PdfViewer;
