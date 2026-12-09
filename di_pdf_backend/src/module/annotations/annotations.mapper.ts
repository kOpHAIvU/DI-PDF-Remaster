import { StoredAnnotation } from './annotations.types';
import { Annotation } from './schemas/annotation.schema';

/** A row as the API answers it. */
export const toStored = (row: Annotation): StoredAnnotation => ({
  id: row.annotationId,
  page: row.page,
  data: row.data,
  resources: row.resources ?? {},
  version: row.version,
});
