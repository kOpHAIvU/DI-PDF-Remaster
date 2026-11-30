import { ACCESS } from '~/services/types';

/** View-only and guest users cannot annotate or save (check was repeated 5× in PdfViewer). */
export const canEditDocument = (access?: string | null) =>
  !!access && access !== ACCESS.VIEW && access !== ACCESS.GUEST;

export const isOwner = (access?: string | null) => access === ACCESS.OWNER;
