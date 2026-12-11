import { useCallback } from 'react';

import { ShareDialog } from '~/components/ShareDialog';
import { useLibrary } from '~/contexts/LibraryContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { libraryService } from '~/services/libraryService';
import { ACCESS, LibraryItem } from '~/services/types';

import { DocumentGrid } from './DocumentGrid';
import { DocumentTable } from './DocumentTable';
import { RenameFileDialog } from './RenameFileDialog';
import { SelectionBar } from './SelectionBar';
import { DocumentBrowserProps } from './types';
import { useDocumentActions } from '../hooks/useDocumentActions';
import { useDocumentSelection } from '../hooks/useDocumentSelection';

/**
 * The file list every Dashboard page shows (Recent, My documents, Shared with me, Starred): grid or table, selection bar,
 * and the row actions with their dialogs. Pages bring the rows, the toolbar and the empty state.
 */
export function DocumentBrowser({
  rows,
  isLoading,
  isDesc = true,
  view,
  toolbar,
  empty,
  allowRemoveFromRecent = false,
  onChanged,
}: DocumentBrowserProps) {
  const { t } = useTranslation();
  const { goToFile } = useAppNavigate();
  const library = useLibrary();
  const selection = useDocumentSelection(rows);
  const { clear: clearSelection } = selection;
  const handleChanged = useCallback(() => {
    clearSelection();
    onChanged();
  }, [clearSelection, onChanged]);
  const actions = useDocumentActions(handleChanged);

  const ownedSelected = selection.selectedRows.filter((row) => row.access === ACCESS.OWNER);
  const sharedSelected = selection.selectedRows.filter((row) => row.access !== ACCESS.OWNER);
  const moveFiles = (files: LibraryItem[]) => library.openMove({ files, folders: [] });

  const rowActions = {
    onOpen: goToFile,
    onShare: actions.startShare,
    onRename: actions.startRename,
    onTrash: (row: LibraryItem) => void library.trashFiles([row]),
    onMove: (row: LibraryItem) => moveFiles([row]),
    onRemoveFromRecent: allowRemoveFromRecent ? actions.removeFromRecent : undefined,
    onToggleStar: (row: LibraryItem) => void library.toggleStar(row),
    isStarred: library.isStarred,
  };

  if (!isLoading && rows.length === 0) return <>{empty}</>;

  return (
    <>
      <span id="drag-hint" className="sr-only">
        {t('dashboard.dragHint')}
      </span>
      {selection.isSelecting ? (
        <SelectionBar
          count={selection.selectedRows.length}
          ownedCount={ownedSelected.length}
          sharedCount={sharedSelected.length}
          isBusy={actions.isBusy}
          onMove={() => {
            moveFiles(ownedSelected);
            clearSelection();
          }}
          onTrash={() => {
            void library.trashFiles(ownedSelected);
            clearSelection();
          }}
          onRemoveFromRecent={allowRemoveFromRecent ? () => actions.removeManyFromRecent(sharedSelected) : undefined}
          onMerge={() => {
            library.openMerge(selection.selectedRows);
            clearSelection();
          }}
          onClear={clearSelection}
        />
      ) : (
        toolbar
      )}
      {/* Switching view re-renders the same rows: no refetch, the scroll position stays. */}
      {view === 'grid' ? (
        <DocumentGrid
          rows={rows}
          isLoading={isLoading}
          isSelecting={selection.isSelecting}
          isSelected={selection.isSelected}
          onToggleSelect={selection.toggle}
          {...rowActions}
        />
      ) : (
        <DocumentTable
          rows={rows}
          isLoading={isLoading}
          isSelecting={selection.isSelecting}
          isSelected={selection.isSelected}
          onToggleSelect={selection.toggle}
          isDesc={isDesc}
          allState={selection.allState}
          onToggleAll={selection.toggleAll}
          {...rowActions}
        />
      )}

      {actions.sharing && (
        // Closing reloads the list (closeShare), so each saved change only has to drop the cached pages.
        <ShareDialog
          file={actions.sharing.file}
          preview={actions.sharing.preview}
          onClose={actions.closeShare}
          onChanged={libraryService.invalidateLists}
        />
      )}
      <RenameFileDialog
        row={actions.renaming}
        isBusy={actions.isBusy}
        onCancel={actions.cancelRename}
        onSubmit={(fileName) => void actions.rename(fileName)}
      />
    </>
  );
}
