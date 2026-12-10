import { StoredAnnotation } from './annotations.types';
import { Annotation } from './schemas/annotation.schema';

/** A row as the API answers it. */
export const toStored = (row: Annotation & { createdAt?: Date }): StoredAnnotation => ({
  id: row.annotationId,
  page: row.page,
  data: row.data,
  resources: row.resources ?? {},
  version: row.version,
  // Rows saved before `order` existed stack in the order they were made.
  order: row.order ?? row.createdAt?.getTime() ?? 0,
});

/**
 * The text a note or text box carries, for the search index. `data` is the EmbedPDF record and stays opaque to the
 * rest of the API: this is the one place that reads into it, so a record format change breaks only here.
 */
export const noteText = (data: unknown): string | null => {
  const contents = (data as { contents?: unknown } | null)?.contents;
  if (typeof contents !== 'string') return null;
  const text = contents.trim();
  return text ? text : null;
};
