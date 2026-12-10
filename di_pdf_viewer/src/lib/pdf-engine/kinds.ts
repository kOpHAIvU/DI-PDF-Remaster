import { KIND_BY_SUBTYPE } from './constants';
import { AnnotationKind } from './types';

/** Our kind for an engine subtype as the backend's history names it ("highlight", "text"…). */
export const kindOfSubtype = (subtype: string | null): AnnotationKind =>
  (subtype && KIND_BY_SUBTYPE[subtype]) || 'other';
