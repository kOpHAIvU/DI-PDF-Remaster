import type { MoveRequest } from '~/contexts/types';

/** Drag data type of Dashboard cards; only drops carrying it are accepted by folders. */
export const DRAG_TYPE = 'application/x-di-pdf';

export function writeDragPayload(dataTransfer: DataTransfer, request: MoveRequest) {
  dataTransfer.setData(DRAG_TYPE, JSON.stringify(request));
  dataTransfer.effectAllowed = 'move';
}

export function readDragPayload(dataTransfer: DataTransfer): MoveRequest | null {
  try {
    const parsed = JSON.parse(dataTransfer.getData(DRAG_TYPE)) as Partial<MoveRequest> | null;
    if (!Array.isArray(parsed?.files) || !Array.isArray(parsed?.folders)) return null;
    return { ...parsed, files: parsed.files, folders: parsed.folders };
  } catch {
    return null;
  }
}
