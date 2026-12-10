import { DragEvent, KeyboardEvent } from 'react';

import { useLibrary } from '~/contexts/LibraryContext';
import { FolderNode } from '~/services/types';
import { DRAG_TYPE, readDragPayload, writeDragPayload } from '~/utils/dragPayload';

/**
 * Drag and drop for a folder of My documents, as a card or a list row: the folder can be dragged onto another folder,
 * cards and folders can be dropped on it, and M opens Move to… (the keyboard way to do the same).
 */
export function useFolderDropTarget(folder: FolderNode, onDropTargetChange: (folderId: string | null) => void) {
  const library = useLibrary();

  return {
    draggable: true,
    'aria-describedby': 'drag-hint',
    onDragStart: (event: DragEvent) => writeDragPayload(event.dataTransfer, { files: [], folders: [folder] }),
    onDragOver: (event: DragEvent) => {
      if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      onDropTargetChange(folder.id);
    },
    onDragLeave: () => onDropTargetChange(null),
    onDrop: (event: DragEvent) => {
      event.preventDefault();
      onDropTargetChange(null);
      const request = readDragPayload(event.dataTransfer);
      if (request && !request.folders.some((item) => item.id === folder.id)) {
        void library.moveTo(request, folder.id).catch(() => undefined);
      }
    },
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'm' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        library.openMove({ files: [], folders: [folder] });
      }
    },
  };
}
