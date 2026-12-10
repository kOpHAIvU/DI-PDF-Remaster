import { MERGE_ERROR, PDF_ERROR } from '~/services/constants';

/** Row errors by server message (spec section 4). */
export const ROW_ERROR_KEYS: Record<string, string> = {
  [MERGE_ERROR.NO_PERMISSION]: 'merge.errors.access',
  [MERGE_ERROR.NOT_FOUND]: 'merge.errors.access',
  // An error message, not a secret: the rule only sees "password".
  // eslint-disable-next-line sonarjs/no-hardcoded-passwords
  [MERGE_ERROR.PASSWORD_PROTECTED]: 'merge.errors.locked',
  [MERGE_ERROR.DAMAGED]: 'merge.errors.damaged',
  [PDF_ERROR.FILE_TOO_LARGE]: 'merge.errors.tooLarge',
  [PDF_ERROR.ONLY_PDF]: 'merge.errors.notPdf',
};

/** Size of a row's first-page preview (spec 5.2: 40 × 52). */
export const PREVIEW_CLASS = 'h-[52px] w-10';

export const RANGE_ALL = 'all';
export const RANGE_CUSTOM = 'custom';
