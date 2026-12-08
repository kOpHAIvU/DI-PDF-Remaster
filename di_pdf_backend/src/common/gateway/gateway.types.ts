import { FileAccess } from '@/module/pdf-files/file-access';

/** `joinPdfRoom` payload. A bare string (the old client) is treated as `{ pdfId }`. */
export type JoinPayload = string | { pdfId: string; shared?: string | null };

export interface RoomAccess {
  access: FileAccess;
  /** Share token used to join. */
  shared: string | null;
}

export interface ClientData {
  userId?: string;
  /** Role per joined file room, checked on join. */
  rooms: Record<string, RoomAccess>;
}
