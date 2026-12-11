'use client';

import { Input, toast } from '@vulh/dsys';
import {
  ChangeEvent,
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { FolderNameDialog } from '~/components/FolderNameDialog';
import { MergeDialog } from '~/components/MergeDialog';
import { MoveDialog } from '~/components/MoveDialog';
import { UploadProcess } from '~/components/Popup/UploadProcess';
import { UploadSucess } from '~/components/Popup/UploadSucess';
import { UploadWarning } from '~/components/Popup/UploadWarning';
import { NO_MERGE_FILES } from '~/constants/merge';
import { MAX_FOLDER_DEPTH, UNDO_TOAST_MS } from '~/constants/organize';
import { ROUTES } from '~/constants/routes';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { ApiError } from '~/services/apiClient';
import { FOLDER_ERROR } from '~/services/constants';
import { libraryService } from '~/services/libraryService';
import { trashService } from '~/services/trashService';
import { FolderColor, FolderNode, LibraryCounts, LibraryItem } from '~/services/types';
import { useGoogleDrivePicker } from '~/views/DashBoard/hooks/useGoogleDrivePicker';
import { usePdfUpload } from '~/views/DashBoard/hooks/usePdfUpload';
import { useStorageUsage } from '~/views/DashBoard/hooks/useStorageUsage';

import { LibraryContextValue, MoveRequest } from './types';

const LibraryContext = createContext<LibraryContextValue | null>(null);

/** Folder API error → i18n key of the message under the name field. */
const folderErrorKey = (error: unknown) => {
  const message = error instanceof ApiError ? error.message : '';
  if (message === FOLDER_ERROR.NAME_TAKEN) return 'folder.nameTaken';
  if (message === FOLDER_ERROR.NAME_INVALID) return 'folder.nameInvalid';
  if (message === FOLDER_ERROR.TOO_DEEP) return 'folder.tooDeep';
  if (message === FOLDER_ERROR.LIMIT) return 'folder.limit';
  return 'folder.failed';
};

const moveErrorKey = (error: unknown) => {
  const message = error instanceof ApiError ? error.message : '';
  if (message === FOLDER_ERROR.NAME_TAKEN) return 'move.nameTaken';
  if (message === FOLDER_ERROR.CYCLE) return 'move.reason.self';
  if (message === FOLDER_ERROR.TOO_DEEP) return 'move.reason.tooDeep';
  return 'move.failed';
};

/** Shared parts of the "a.pdf, b.pdf and 3 more" line. */
const describeNames = (names: string[], more: (count: number) => string) =>
  names.length <= 2 ? names.join(', ') : `${names.slice(0, 2).join(', ')} ${more(names.length - 2)}`;

/**
 * Library state for signed-in pages (see `LibraryContextValue`). Lives in the Dashboard layout, so the sidebar, the
 * header and the page share one folder tree, one upload flow and one set of dialogs.
 */
export function LibraryProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { navigate, goToFile } = useAppNavigate();
  const [folders, setFolders] = useState<FolderNode[]>([]);
  const [foldersLoaded, setFoldersLoaded] = useState(false);
  const [foldersKey, setFoldersKey] = useState(0);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [version, setVersion] = useState(0);
  const [counts, setCounts] = useState<LibraryCounts | null>(null);
  const [countsKey, setCountsKey] = useState(0);
  const [starOverrides, setStarOverrides] = useState<Record<string, boolean>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  const storage = useStorageUsage(true);
  const { reload: reloadStorage } = storage;

  useEffect(() => {
    let cancelled = false;
    libraryService
      .getFolderTree()
      .then((tree) => !cancelled && setFolders(tree))
      .catch((error: unknown) => console.error('Get folders error:', error))
      .finally(() => !cancelled && setFoldersLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [foldersKey]);

  // Badges follow every library change (foldersKey) and every star (countsKey). A failure just hides them.
  useEffect(() => {
    let cancelled = false;
    libraryService
      .getCounts()
      .then((next) => !cancelled && setCounts(next))
      .catch((error: unknown) => {
        console.error('Get counts error:', error);
        if (!cancelled) setCounts(null);
      });
    return () => {
      cancelled = true;
    };
  }, [foldersKey, countsKey]);

  const notifyChanged = useCallback(() => {
    libraryService.invalidateLists();
    setVersion((value) => value + 1);
    setFoldersKey((value) => value + 1);
    setStarOverrides({});
    reloadStorage();
  }, [reloadStorage]);

  const pdfUpload = usePdfUpload(notifyChanged);
  const { upload: uploadFile, showWarning } = pdfUpload;
  const upload = useCallback((file: File) => void uploadFile(file, currentFolderId), [uploadFile, currentFolderId]);
  const openDrivePicker = useGoogleDrivePicker({ onPicked: upload, onError: showWarning });

  // --- New / rename folder dialog ---
  const [nameDialog, setNameDialog] = useState<
    { mode: 'create'; parentId: string | null } | { mode: 'rename'; folder: FolderNode } | null
  >(null);
  const [nameError, setNameError] = useState<string | null>(null);
  // The name the error is about ("A folder named “Finance” is already here").
  const [nameErrorFor, setNameErrorFor] = useState('');
  const [nameBusy, setNameBusy] = useState(false);

  const openNewFolder = useCallback(
    (parentId?: string | null) => {
      setNameError(null);
      setNameDialog({ mode: 'create', parentId: parentId === undefined ? currentFolderId : parentId });
    },
    [currentFolderId],
  );
  const openRenameFolder = useCallback((folder: FolderNode) => {
    setNameError(null);
    setNameDialog({ mode: 'rename', folder });
  }, []);

  const submitName = async (name: string) => {
    if (!nameDialog) return;
    setNameBusy(true);
    try {
      if (nameDialog.mode === 'create') {
        await libraryService.createFolder(name, nameDialog.parentId);
        toast.success(t('folder.created', { name }));
      } else {
        await libraryService.updateFolder(nameDialog.folder.id, { name });
      }
      setNameDialog(null);
      notifyChanged();
    } catch (error) {
      setNameErrorFor(name);
      setNameError(folderErrorKey(error));
    } finally {
      setNameBusy(false);
    }
  };

  // --- Move ---
  const [moveRequest, setMoveRequest] = useState<MoveRequest | null>(null);
  const [mergeFiles, setMergeFiles] = useState<LibraryItem[] | null>(null);
  const openMerge = useCallback((files: LibraryItem[] = []) => setMergeFiles(files), []);
  const [moveBusy, setMoveBusy] = useState(false);

  const moveTo = useCallback(
    async (request: MoveRequest, targetFolderId: string | null) => {
      const previous = [
        ...request.files.map((file) => ({ kind: 'file' as const, id: file.fileId, from: file.folderId ?? null })),
        ...request.folders.map((folder) => ({ kind: 'folder' as const, id: folder.id, from: folder.parentId })),
      ];
      try {
        const result = await libraryService.moveItems({
          fileIds: request.files.map((file) => file.fileId),
          folderIds: request.folders.map((folder) => folder.id),
          targetFolderId,
        });
        notifyChanged();
        const undo = async () => {
          // Put each item back where it was, grouped by its old place.
          const groups = new Map<string, { fileIds: string[]; folderIds: string[]; target: string | null }>();
          for (const item of previous) {
            const key = item.from ?? 'root';
            const group = groups.get(key) ?? { fileIds: [], folderIds: [], target: item.from };
            (item.kind === 'file' ? group.fileIds : group.folderIds).push(item.id);
            groups.set(key, group);
          }
          try {
            for (const group of groups.values()) {
              await libraryService.moveItems({
                fileIds: group.fileIds,
                folderIds: group.folderIds,
                targetFolderId: group.target,
              });
            }
          } catch (error) {
            console.error('Undo move failed:', error);
            toast.error(t('move.undoFailed'));
          }
          notifyChanged();
        };
        toast.success(t('move.done', { folder: result.target?.name ?? t('nav.myFiles') }), {
          duration: UNDO_TOAST_MS,
          action: { label: t('common.undo'), onClick: () => void undo() },
          cancel: {
            label: t('move.openFolder'),
            onClick: () => navigate(result.target ? ROUTES.FOLDER(result.target.id) : ROUTES.FILES),
          },
        });
      } catch (error) {
        console.error('Move failed:', error);
        toast.error(t(moveErrorKey(error)));
        throw error;
      }
    },
    [navigate, notifyChanged, t],
  );

  const submitMove = async (targetFolderId: string | null) => {
    if (!moveRequest) return;
    setMoveBusy(true);
    try {
      await moveTo(moveRequest, targetFolderId);
      setMoveRequest(null);
    } catch {
      // The toast said why; the dialog stays open to pick another folder.
    } finally {
      setMoveBusy(false);
    }
  };

  const createFolderFromMove = async (name: string, parentId: string | null) => {
    try {
      const created = await libraryService.createFolder(name, parentId);
      setFolders((current) => [...current, created]);
      return created;
    } catch (error) {
      toast.error(t(folderErrorKey(error), { name, max: MAX_FOLDER_DEPTH }));
      return null;
    }
  };

  // --- Trash ---
  const trashFiles = useCallback(
    async (rows: { fileId: string; fileName: string }[]) => {
      if (rows.length === 0) return;
      const results = await Promise.allSettled(rows.map((row) => trashService.trashFile(row.fileId)));
      const done = rows.filter((_, position) => results[position].status === 'fulfilled');
      if (done.length === 0) {
        toast.error(t('trash.failed'));
        return;
      }
      notifyChanged();
      const undo = async () => {
        try {
          await trashService.restore({ fileIds: done.map((row) => row.fileId), folderIds: [] });
        } catch (error) {
          console.error('Undo trash failed:', error);
          toast.error(t('trash.undoFailed'));
        }
        notifyChanged();
      };
      const message =
        done.length === 1 ? t('trash.moved', { name: done[0].fileName }) : t('trash.movedMany', { count: done.length });
      toast.success(message, {
        duration: UNDO_TOAST_MS,
        action: { label: t('common.undo'), onClick: () => void undo() },
      });
      if (done.length < rows.length) toast.error(t('trash.partial', { done: done.length, count: rows.length }));
    },
    [notifyChanged, t],
  );

  const trashFolder = useCallback(
    async (folder: FolderNode) => {
      try {
        await libraryService.trashFolder(folder.id);
      } catch (error) {
        console.error('Trash folder failed:', error);
        toast.error(t('trash.failed'));
        return;
      }
      if (currentFolderId === folder.id) navigate(folder.parentId ? ROUTES.FOLDER(folder.parentId) : ROUTES.FILES);
      notifyChanged();
      toast.success(t('trash.moved', { name: folder.name }), {
        duration: UNDO_TOAST_MS,
        action: {
          label: t('common.undo'),
          onClick: () =>
            void trashService
              .restore({ fileIds: [], folderIds: [folder.id] })
              .catch(() => toast.error(t('trash.undoFailed')))
              .finally(notifyChanged),
        },
      });
    },
    [currentFolderId, navigate, notifyChanged, t],
  );

  // --- Stars ---
  const isStarred = useCallback(
    (row: { fileId: string; starred?: boolean }) => starOverrides[row.fileId] ?? !!row.starred,
    [starOverrides],
  );
  const setFolderColor = useCallback(
    async (folder: FolderNode, color: FolderColor) => {
      if (folder.color === color) return;
      try {
        await libraryService.updateFolder(folder.id, { color });
        notifyChanged();
      } catch (error) {
        console.error('Folder colour failed:', error);
        toast.error(t('folder.colorFailed'));
      }
    },
    [notifyChanged, t],
  );

  const toggleStar = useCallback(
    async (row: { fileId: string; starred?: boolean }) => {
      const next = !(starOverrides[row.fileId] ?? !!row.starred);
      setStarOverrides((current) => ({ ...current, [row.fileId]: next }));
      try {
        await libraryService.setStarred(row.fileId, next);
        setCountsKey((value) => value + 1);
      } catch (error) {
        console.error('Star failed:', error);
        setStarOverrides((current) => ({ ...current, [row.fileId]: !next }));
        toast.error(t('star.failed'));
      }
    },
    [starOverrides, t],
  );

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow picking the same file again
    if (file) upload(file);
  };

  const openFilePicker = useCallback(() => inputRef.current?.click(), []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      folders,
      foldersLoaded,
      currentFolderId,
      setCurrentFolderId,
      searchQuery,
      setSearchQuery,
      searchOpen,
      setSearchOpen,
      counts,
      version,
      notifyChanged,
      storage: storage.usage,
      isUploading: pdfUpload.isUploading,
      upload,
      openFilePicker,
      openDrivePicker,
      openNewFolder,
      openRenameFolder,
      setFolderColor,
      openMove: setMoveRequest,
      openMerge,
      moveTo,
      trashFiles,
      trashFolder,
      toggleStar,
      isStarred,
    }),
    [
      folders,
      foldersLoaded,
      currentFolderId,
      searchQuery,
      searchOpen,
      counts,
      version,
      notifyChanged,
      storage.usage,
      pdfUpload.isUploading,
      upload,
      openFilePicker,
      openDrivePicker,
      openNewFolder,
      openRenameFolder,
      setFolderColor,
      openMerge,
      moveTo,
      trashFiles,
      trashFolder,
      toggleStar,
      isStarred,
    ],
  );

  const moveNames = moveRequest
    ? [...moveRequest.folders.map((f) => f.name), ...moveRequest.files.map((f) => f.fileName)]
    : [];
  const moveParents = moveRequest
    ? new Set([
        ...moveRequest.files.map((file) => file.folderId ?? null),
        ...moveRequest.folders.map((folder) => folder.parentId),
      ])
    : new Set<string | null>();

  return (
    <LibraryContext.Provider value={value}>
      {children}

      <Input ref={inputRef} accept=".pdf" type="file" onChange={handleFileChange} className="hidden" tabIndex={-1} />
      {pdfUpload.warning.visible && <UploadWarning text={pdfUpload.warningText} />}
      {pdfUpload.success.visible && <UploadSucess />}
      {pdfUpload.isUploading && <UploadProcess />}

      <FolderNameDialog
        open={!!nameDialog}
        mode={nameDialog?.mode ?? 'create'}
        initialName={nameDialog?.mode === 'rename' ? nameDialog.folder.name : undefined}
        isBusy={nameBusy}
        errorKey={nameError}
        errorValues={{ max: MAX_FOLDER_DEPTH, name: nameErrorFor }}
        onCancel={() => setNameDialog(null)}
        onSubmit={(name) => void submitName(name)}
      />
      <MoveDialog
        open={!!moveRequest}
        title={
          moveRequest && moveNames.length === 1
            ? t('move.titleOne', { name: moveNames[0] })
            : t('move.title', { count: moveNames.length })
        }
        description={describeNames(moveNames, (count) => t('move.andMore', { count }))}
        folders={folders}
        movingFolderIds={moveRequest?.folders.map((folder) => folder.id) ?? []}
        currentParent={moveParents.size === 1 ? [...moveParents][0] : undefined}
        isBusy={moveBusy}
        onCancel={() => setMoveRequest(null)}
        onMove={(target) => void submitMove(target)}
        onCreateFolder={createFolderFromMove}
      />
      <MergeDialog
        open={!!mergeFiles}
        initialFiles={mergeFiles ?? NO_MERGE_FILES}
        storageLeft={storage.usage ? storage.usage.limit - storage.usage.used : null}
        onClose={() => setMergeFiles(null)}
        onMerged={(file, count) => {
          setMergeFiles(null);
          notifyChanged();
          // Stays on the dashboard for when the user comes back from the viewer (spec 5.2).
          toast.success(t('merge.merged', { count, name: file.fileName }));
          goToFile(file._id);
        }}
      />
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const value = useContext(LibraryContext);
  if (!value) throw new Error('useLibrary must be used inside LibraryProvider');
  return value;
}

/** The library when the page is inside the Dashboard layout, otherwise `null` (e.g. signed-out visitors). */
export function useOptionalLibrary() {
  return useContext(LibraryContext);
}
