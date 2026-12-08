'use client';

import { Core } from '@pdftron/webviewer';
import { Button, toast } from '@vulh/dsys';
import { useParams, useSearchParams } from 'next/navigation';
import { MouseEvent, useCallback, useEffect, useRef, useState } from 'react';

import { AccountMenu } from '~/components/AccountMenu';
import { Loading } from '~/components/Loading';
import { NoPermission } from '~/components/NoPermission';
import { ShapePop } from '~/components/Popup/ShapePop';
import { ShapeAnnotation } from '~/components/Popup/ShapePop/types';
import { TextPop } from '~/components/Popup/TextPop';
import { ShareDialog } from '~/components/ShareDialog';
import { ShortcutsDialog } from '~/components/ShortcutsDialog';
import { useAuth } from '~/contexts/AuthContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import { useUserInfo } from '~/hooks/useUserInfo';
import NotFoundLayout from '~/layout/NotFoundLayout';
import { canEditDocument, isOwner } from '~/utils/access';
import { hasInAppHistory } from '~/utils/navigationHistory';

import { AnnotationToolbar } from './components/AnnotationToolbar';
import { ViewerControls } from './components/ViewerControls';
import { ViewerHeader } from './components/ViewerHeader';
import { DOWNLOAD_WARNING_MS, FREE_TEXT_SUBJECT, POPUP_MARGIN, POPUP_OFFSET, POPUP_SIZE } from './constants';
import { useAnnotationAutosave } from './hooks/useAnnotationAutosave';
import { replaceAnnotations, useAnnotationCollab } from './hooks/useAnnotationCollab';
import { useFirstPagePreview } from './hooks/useFirstPagePreview';
import { usePageNavigation } from './hooks/usePageNavigation';
import { usePdfDocument } from './hooks/usePdfDocument';
import { usePdfZoom } from './hooks/usePdfZoom';
import { useViewerShortcuts } from './hooks/useViewerShortcuts';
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
  const { goBack, goHome, goSignIn } = useAppNavigate();
  const { isAuthenticated } = useAuth();
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const shared = searchParams.get('shared');

  const viewerRef = useRef<HTMLDivElement>(null);
  const isImportingRef = useRef(false);
  const [permissionPopup, setPermissionPopup] = useState(false);
  const [popupPosition, setPopupPosition] = useState<{ x: number; y: number } | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  // On phones the annotation editor docks to the bottom edge instead of floating next to the click.
  const { isMobile } = useBreakpoint();

  const { status, pdfData, file, initialXfdf, refreshMetadata } = usePdfDocument(id, shared);
  const canEdit = canEditDocument(pdfData?.access);
  // View / Guest see "Owned by …" under the file name instead of the save status.
  const owner = useUserInfo(pdfData && !canEdit ? pdfData.ownerId : undefined);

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
  const firstPage = useFirstPagePreview(file?.blob, permissionPopup);

  const { save: saveAnnotations } = autosave;
  const saveNow = useCallback(() => void saveAnnotations(), [saveAnnotations]);
  useViewerShortcuts({ onSave: canEdit ? saveNow : undefined, onShowShortcuts: () => setShortcutsOpen(true) });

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
    instance.UI.downloadPdf({ filename: pdfData.fileName }).catch(() =>
      toast.error(t('viewer.downloadFailedTitle'), {
        description: t('viewer.downloadFailed'),
        duration: DOWNLOAD_WARNING_MS,
        closeButton: true,
      }),
    );
  };

  // Back in history when the previous page is in this app; a file opened from a link goes to the dashboard.
  const handleBack = () => (hasInAppHistory() ? goBack() : goHome());

  const handleViewerClick = (event: MouseEvent) => setPopupPosition(clampPopupPosition(event.clientX, event.clientY));

  if (status === 'not-found') return <NotFoundLayout />;
  if (status === 'no-permission') {
    return (
      <div className="h-dvh bg-background p-4">
        <NoPermission />
      </div>
    );
  }
  if (status === 'loading' || !pdfData) {
    return (
      <div className="flex h-dvh w-full items-center justify-center overflow-hidden bg-background">
        <Loading />
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <ViewerHeader
        fileName={pdfData.fileName}
        canEdit={canEdit}
        canShare={isOwner(pdfData.access)}
        saveStatus={autosave.status}
        ownerName={owner?.fullName ?? ''}
        onBack={handleBack}
        onSave={saveNow}
        onDownload={handleDownload}
        onShare={() => setPermissionPopup(true)}
        account={
          isAuthenticated ? (
            <AccountMenu
              onShowShortcuts={() => setShortcutsOpen(true)}
              // Logging out saves unsaved annotations first (spec 6.4).
              onBeforeLogout={canEdit && autosave.hasPendingWork ? () => autosave.save() : undefined}
            />
          ) : (
            <Button variant="outline" size="sm" onClick={() => goSignIn()}>
              {t('common.signIn')}
            </Button>
          )
        }
      />

      <main className="relative min-h-0 flex-1 bg-muted">
        <div ref={viewerRef} className="absolute inset-0" onClick={handleViewerClick} />

        <ViewerControls
          zoomLevel={zoom.zoomLevel}
          fitMode={zoom.fitMode}
          onZoomChange={zoom.setZoom}
          onFitModeChange={zoom.setFitMode}
          onZoomIn={zoom.zoomIn}
          onZoomOut={zoom.zoomOut}
          currentPage={pages.currentPage}
          totalPages={pages.totalPages}
          onGoToPage={pages.goToPage}
        />

        {canEdit && <AnnotationToolbar instance={instance} />}
      </main>

      {permissionPopup && (
        <ShareDialog
          file={pdfData}
          preview={{ thumbnailUrl: firstPage, pageCount: pages.totalPages || undefined }}
          onClose={() => setPermissionPopup(false)}
          onChanged={() => void refreshMetadata()}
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

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} canEdit={canEdit} />
    </div>
  );
}

export default PdfViewer;
