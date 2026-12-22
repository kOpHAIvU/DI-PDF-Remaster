export interface StoredAnnotation {
  id: string;
  page: number;
  data: unknown;
  resources: Record<string, string>;
  version: number;
  /** Drawing order on its page, higher in front. */
  order: number;
}

/** One op's outcome: saved with its new version, or refused as stale (409) with the row as it is now. */
export type BatchResult =
  | { annotationId: string; status: 200; version: number }
  | { annotationId: string; status: 409; version: number; current: StoredAnnotation | null };

export type SavedOp =
  | { type: 'upsert'; annotation: StoredAnnotation }
  | { type: 'delete'; id: string; version: number };

export interface AnnotationsChangedEvent {
  pdfId: string;
  ops: SavedOp[];
  /** The socket id of the editor who saved, so their own client can ignore it; null when unknown. */
  by: string | null;
}
