import { FileAccess } from '@/module/pdf-files/file-access';

/** `joinPdfRoom` payload. A bare string (the old client) is treated as `{ pdfId }`. */
export type JoinPayload = string | { pdfId: string; shared?: string | null };

export interface RoomAccess {
  access: FileAccess;
  /** Share token used to join, so the role can be re-checked with the same inputs. */
  shared: string | null;
  checkedAt: number;
}

export interface ClientData {
  userId?: string;
  /** Role per joined file room. Re-checked before relaying edits (see `ROLE_RECHECK_MS`). */
  rooms: Record<string, RoomAccess>;
}
