import { FileIdSource } from './file-access.types';

/** Metadata key `@RequireFileRole` stores its requirement under. */
export const FILE_ROLE_KEY = 'fileRole';

/** Default place to read the file id from: the `:id` route param. */
export const DEFAULT_FILE_ID_SOURCE: FileIdSource = { in: 'params', key: 'id' };
