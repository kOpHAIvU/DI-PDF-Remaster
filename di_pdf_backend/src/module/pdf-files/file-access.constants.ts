import { FileIdSource } from './file-access.types';

export const FILE_ROLE_KEY = 'fileRole';

export const DEFAULT_FILE_ID_SOURCE: FileIdSource = { in: 'params', key: 'id' };
