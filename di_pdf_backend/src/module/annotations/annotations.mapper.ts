import { RevisionRecord } from './annotation-history.types';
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

/** The engine subtype of a record ("highlight", "ink"…), for the history timeline; null when it has none. */
export const annotationSubtype = (data: unknown): string | null => {
  const subtype = (data as { subtype?: unknown } | null)?.subtype;
  return typeof subtype === 'string' ? subtype : null;
};

/** A history revision as a row the viewer can show. */
export const revisionToStored = (revision: RevisionRecord): StoredAnnotation => ({
  id: revision.annotationId,
  page: revision.page,
  data: revision.data,
  resources: revision.resources ?? {},
  version: revision.version,
  order: revision.order,
});

/** Whether two rows draw the same annotation (versions aside): a restore leaves such a row alone. */
export const sameContent = (a: StoredAnnotation, b: StoredAnnotation) =>
  a.page === b.page &&
  a.order === b.order &&
  JSON.stringify(a.data) === JSON.stringify(b.data) &&
  JSON.stringify(a.resources) === JSON.stringify(b.resources);
