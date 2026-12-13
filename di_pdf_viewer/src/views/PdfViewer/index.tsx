'use client';

import { Button, toast } from '@vulh/dsys';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';

import { AccountMenu } from '~/components/AccountMenu';
import { Loading } from '~/components/Loading';
import { NoPermission } from '~/components/NoPermission';
import { NotificationBell } from '~/components/NotificationBell';
import { ShareDialog } from '~/components/ShareDialog';
import { ShortcutsDialog } from '~/components/ShortcutsDialog';
import { THEMES } from '~/constants/theme';
import { useAuth } from '~/contexts/AuthContext';
import { useTheme } from '~/contexts/ThemeContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useRouteId } from '~/hooks/useRouteId';
import { useTranslation } from '~/hooks/useTranslation';
import { useUserInfo } from '~/hooks/useUserInfo';
import NotFoundLayout from '~/layout/NotFoundLayout';
import { AnnotationInfo, PdfEngine, PdfEngineView } from '~/lib/pdf-engine';
import { canEditDocument, isOwner } from '~/utils/access';
import { downloadBlob } from '~/utils/file';
import { hasInAppHistory } from '~/utils/navigationHistory';
import { markOnboardingStep } from '~/utils/onboarding';

import { ActionSheet } from './components/ActionSheet';
import { NotePopover } from './components/NotePopover';
import { PreviewBar } from './components/PreviewBar';
import { PreviewOutlines } from './components/PreviewOutlines';
import { ReviewPanel } from './components/ReviewPanel';
import { AnnotationsTab } from './components/ReviewPanel/AnnotationsTab';
import { HistoryTab } from './components/ReviewPanel/HistoryTab';
import { ReviewTab } from './components/ReviewPanel/types';
import { SelectionEditor } from './components/SelectionEditor';
import { SignatureDialog } from './components/SignatureDialog';
import { ToolRail } from './components/ToolRail';
import { ToolStatusPill } from './components/ToolStatusPill';
import { ViewerContextMenu } from './components/ViewerContextMenu';
import { ViewerControls } from './components/ViewerControls';
import { ViewerHeader } from './components/ViewerHeader';
import { DOWNLOAD_WARNING_MS } from './constants';
import { useActiveTool } from './hooks/useActiveTool';
import { useAnnotationAutosave } from './hooks/useAnnotationAutosave';
import { useAnnotationCollab } from './hooks/useAnnotationCollab';
import { useAnnotationHistory } from './hooks/useAnnotationHistory';
import { useAnnotationList } from './hooks/useAnnotationList';
import { useEditorShortcuts } from './hooks/useEditorShortcuts';
import { useEngineSession } from './hooks/useEngineSession';
import { useEraser } from './hooks/useEraser';
import { useFirstPagePreview } from './hooks/useFirstPagePreview';
import { useHistoryPreview } from './hooks/useHistoryPreview';
import { useInitialPage } from './hooks/useInitialPage';
import { useNoteViewer } from './hooks/useNoteViewer';
import { useNoTextHint } from './hooks/useNoTextHint';
import { usePageNavigation } from './hooks/usePageNavigation';
import { usePdfDocument } from './hooks/usePdfDocument';
import { usePdfZoom } from './hooks/usePdfZoom';
import { useSignaturePlacement } from './hooks/useSignaturePlacement';
import { useViewerMenus } from './hooks/useViewerMenus';

/** Re-exported for existing imports; the types now live in `~/services/types`. */
export type { PdfData, SharedLink, SharedUser } from '~/services/types';

function PdfViewer() {
  const { t } = useTranslation();
  const { goBack, goHome, goSignIn } = useAppNavigate();
  const { isAuthenticated, profile } = useAuth();
  const { resolvedTheme } = useTheme();
  const id = useRouteId();
  const searchParams = useSearchParams();
  const shared = searchParams.get('shared');

  const viewerRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<PdfEngine | null>(null);
  const [permissionPopup, setPermissionPopup] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewTab, setReviewTab] = useState<ReviewTab>('annotations');
  const reviewButtonRef = useRef<HTMLButtonElement>(null);
  const { md } = useBreakpoint();

  const { status, pdfData, file, initialAnnotations, refreshMetadata } = usePdfDocument(id, shared);
  const canEdit = canEditDocument(pdfData?.access);
  // View / Guest see "Owned by …" under the file name instead of the save status.
  const owner = useUserInfo(pdfData && !canEdit ? pdfData.ownerId : undefined);

  // The save status hears of changes through this; the session is wired to it below.
  const markDirtyRef = useRef<() => void>(() => undefined);
  const session = useEngineSession(engine, id, shared, initialAnnotations, () => markDirtyRef.current());
  const userId = profile?._id;
  const recordMarkup = useCallback(() => markOnboardingStep(userId, 'markup'), [userId]);
  const autosave = useAnnotationAutosave(session.saveChanges, canEdit, recordMarkup);
  markDirtyRef.current = autosave.markDirty;
  const history = useAnnotationHistory(id, shared, canEdit && reviewOpen && reviewTab === 'history');
  useAnnotationCollab(
    id,
    shared,
    session.sync,
    () => {
      // Someone else's file went to Trash while it was open: say so and leave (spec 6.4).
      if (isOwner(pdfData?.access)) return;
      toast.error(t('trash.trashedByOwner'));
      goHome();
    },
    history.stale,
  );
  const preview = useHistoryPreview({
    engine,
    sync: session.sync,
    pdfId: id,
    shared,
    flush: autosave.save,
    entries: history.entries,
  });
  const previewEntry = preview.entry;

  const zoom = usePdfZoom(engine, viewerRef);
  const pages = usePageNavigation(engine);
  const pageParam = Number(searchParams.get('page'));
  useInitialPage(
    engine,
    Number.isInteger(pageParam) && pageParam > 0 ? pageParam : null,
    searchParams.get('q'),
    pages.goToPage,
  );
  const firstPage = useFirstPagePreview(file?.blob, permissionPopup);

  const { save: saveAnnotations } = autosave;
  const saveNow = useCallback(() => void saveAnnotations(), [saveAnnotations]);
  useEffect(() => {
    if (permissionPopup) engine?.clearSelection();
  }, [permissionPopup, engine]);

  const handleDownload = () => {
    if (!pdfData || !engine) return;
    engine
      .download()
      .then((blob) => downloadBlob(blob, pdfData.fileName))
      .catch(() =>
        toast.error(t('viewer.downloadFailedTitle'), {
          description: t('viewer.downloadFailed'),
          duration: DOWNLOAD_WARNING_MS,
          closeButton: true,
        }),
      );
  };

  const activeTool = useActiveTool(engine);
  useEraser(engine, viewerRef, canEdit && activeTool.tool === 'eraser');
  const noText = useNoTextHint(engine, viewerRef, canEdit ? activeTool.tool : 'select');
  const signing = useSignaturePlacement(engine, profile?._id);
  const viewedNote = useNoteViewer(engine, viewerRef, canEdit);

  const menus = useViewerMenus({
    engine,
    viewerRef,
    canEdit,
    selection: session.selection,
    onZoomIn: zoom.zoomIn,
    onZoomOut: zoom.zoomOut,
    onDownload: handleDownload,
    onAddSignature: (page, point) => signing.addAt({ page, point }),
  });
  const editingNote = menus.editing?.kind === 'note' ? menus.editing : null;
  const annotationList = useAnnotationList(engine, profile?.fullName ?? null, reviewOpen);

  // Selecting on the page shows its row (plan 5.4).
  useEffect(() => {
    if (session.selection.length > 0 && !previewEntry) setReviewTab('annotations');
  }, [session.selection, previewEntry]);

  const toggleReview = useCallback(() => {
    setReviewOpen((open) => {
      // On phones the drawer is a floating surface: it closes the others (principle 2).
      if (!open && !md) menus.closeMenu();
      return !open;
    });
  }, [md, menus]);

  /** A row was chosen: go to it on the page and select it; a note opens its popover. */
  const openAnnotation = (item: AnnotationInfo) => {
    if (!engine) return;
    engine.focus(item.id, { select: false });
    if (item.kind === 'note') {
      if (canEdit) menus.editor.open(item.id);
      else {
        engine.select([item.id]);
        viewedNote.open(item);
      }
    } else if (canEdit) menus.editor.selectQuietly(item.id);
    else engine.select([item.id]);
    // The phone drawer covers the page: get out of the way.
    if (!md) setReviewOpen(false);
  };
  const floatingOpen = !!menus.menu || !!menus.editing || !!viewedNote.note || permissionPopup;

  useEditorShortcuts({
    engine,
    canEdit,
    selection: session.selection,
    actions: menus.actions,
    onSave: saveNow,
    onShowShortcuts: () => setShortcutsOpen(true),
    onToggleReview: toggleReview,
  });

  // Back in history when the previous page is in this app; a file opened from a link goes to the dashboard.
  const handleBack = () => (hasInAppHistory() ? goBack() : goHome());

  if (status === 'not-found') return <NotFoundLayout />;
  if (status === 'no-permission') {
    return (
      <div className="h-full bg-background p-4">
        <NoPermission />
      </div>
    );
  }
  if (status === 'loading' || !pdfData || !file) {
    return (
      <div className="flex h-full w-full items-center justify-center overflow-hidden bg-background">
        <Loading />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      <ViewerHeader
        withSidebar={isAuthenticated}
        fileName={pdfData.fileName}
        canEdit={canEdit}
        canShare={isOwner(pdfData.access)}
        saveStatus={autosave.status}
        ownerName={owner?.fullName ?? ''}
        onBack={handleBack}
        onSave={saveNow}
        onDownload={handleDownload}
        onShare={() => setPermissionPopup(true)}
        reviewOpen={reviewOpen}
        onToggleReview={toggleReview}
        reviewButtonRef={reviewButtonRef}
        previewing={!!previewEntry}
        account={
          isAuthenticated ? (
            <>
              <NotificationBell />
              <AccountMenu
                onShowShortcuts={() => setShortcutsOpen(true)}
                // Logging out saves unsaved annotations first (spec 6.4).
                onBeforeLogout={canEdit && autosave.hasPendingWork ? () => autosave.save() : undefined}
              />
            </>
          ) : (
            <Button variant="outline" size="sm" onClick={() => goSignIn()}>
              {t('common.signIn')}
            </Button>
          )
        }
      />

      <div className="flex min-h-0 flex-1">
        <main className="relative min-h-0 min-w-0 flex-1 bg-muted">
          <div ref={viewerRef} className="absolute inset-0">
            <PdfEngineView
              className="size-full"
              file={file.blob}
              readOnly={!canEdit}
              author={profile?.fullName ?? null}
              dark={resolvedTheme === THEMES.DARK}
              onReady={setEngine}
              onError={(error) => console.error('Opening the PDF failed:', error)}
            />
          </div>
          {!session.loaded && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <Loading />
            </div>
          )}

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

          {engine && previewEntry && (
            <>
              <PreviewBar
                entry={previewEntry}
                savedBy={
                  previewEntry.userId === profile?._id
                    ? t('viewer.history.you')
                    : (previewEntry.userName ?? t('viewer.history.someone'))
                }
                busy={preview.busy}
                onBack={() => void preview.end()}
                onRestore={() => void preview.restoreVersion()}
              />
              <PreviewOutlines
                engine={engine}
                ids={previewEntry.changes
                  .filter((change) => change.type !== 'delete')
                  .map((change) => change.annotationId)}
              />
            </>
          )}

          {canEdit && engine && !previewEntry && (
            <>
              <ToolRail
                engine={engine}
                signatures={signing.signatures}
                authorName={profile?.fullName ?? ''}
                suppressed={floatingOpen}
                onPanelOpen={() => {
                  menus.closeMenu();
                  engine.clearSelection();
                }}
                onAddSignature={signing.openDialog}
                onRemoveSignature={signing.remove}
              />
              <ToolStatusPill tool={activeTool.tool} placing={activeTool.placing} noText={noText} />
            </>
          )}
        </main>

        <ReviewPanel
          open={reviewOpen}
          onOpenChange={setReviewOpen}
          tab={reviewTab}
          onTabChange={setReviewTab}
          showHistory={canEdit}
          annotationCount={annotationList.items.length}
          annotations={
            <AnnotationsTab
              list={annotationList}
              selectedIds={session.selection.map((item) => item.id)}
              canEdit={canEdit}
              returnFocusRef={reviewButtonRef}
              onOpen={openAnnotation}
              onEditStyle={(annotationId) => {
                engine?.focus(annotationId, { select: false });
                menus.editor.open(annotationId);
              }}
              onDuplicate={(annotationId) => menus.actions.duplicate([annotationId])}
              onDelete={(annotationId) => menus.actions.remove([annotationId])}
            />
          }
          history={
            <HistoryTab
              history={history}
              previewId={previewEntry?.id ?? null}
              busy={preview.busy}
              meId={profile?._id ?? null}
              liveIds={previewEntry ? preview.liveIds : new Set(annotationList.items.map((item) => item.id))}
              onSelect={(entry) => void preview.preview(entry)}
              onRestoreOne={(change) => void preview.restoreOne(change)}
            />
          }
        />
      </div>

      {permissionPopup && (
        <ShareDialog
          file={pdfData}
          preview={{ thumbnailUrl: firstPage, pageCount: pages.totalPages || undefined }}
          onClose={() => setPermissionPopup(false)}
          onChanged={() => void refreshMetadata()}
        />
      )}

      {engine && !permissionPopup && !menus.menu && (editingNote || viewedNote.note) && (
        <NotePopover
          key={(editingNote ?? viewedNote.note)?.id}
          engine={engine}
          note={(editingNote ?? viewedNote.note)!}
          readOnly={!canEdit}
          authorName={profile?.fullName ?? ''}
          pdfId={isAuthenticated ? id : undefined}
          onClose={editingNote ? menus.editor.close : viewedNote.close}
        />
      )}

      {canEdit && engine && signing.dialogOpen && (
        <SignatureDialog open onOpenChange={(open) => !open && signing.closeDialog()} onPlace={signing.handlePlace} />
      )}

      {canEdit && engine && menus.editing && !editingNote && !permissionPopup && !menus.menu && (
        <SelectionEditor
          key={menus.editing.id}
          engine={engine}
          annotation={menus.editing}
          onClose={menus.editor.close}
          onDelete={() => menus.editing && menus.actions.remove([menus.editing.id])}
        />
      )}

      {menus.menu &&
        (menus.menu.sheet ? (
          <ActionSheet menu={menus.menu} items={menus.items} onClose={menus.closeMenu} />
        ) : (
          <ViewerContextMenu menu={menus.menu} items={menus.items} onClose={menus.closeMenu} />
        ))}

      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} canEdit={canEdit} />
    </div>
  );
}

export default PdfViewer;
