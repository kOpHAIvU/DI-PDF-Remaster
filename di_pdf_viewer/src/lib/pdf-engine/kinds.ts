import { KIND_BY_SUBTYPE } from './constants';
import { AnnotationKind } from './types';

export const kindOfSubtype = (subtype: string | null): AnnotationKind =>
  (subtype && KIND_BY_SUBTYPE[subtype]) || 'other';
