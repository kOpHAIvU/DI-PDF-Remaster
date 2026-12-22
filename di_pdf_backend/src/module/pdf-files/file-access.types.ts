import { HydratedDocument } from 'mongoose';

import { AccessTokenIdentity } from '@/module/access-tokens/access-tokens.types';

import { PdfFile } from './schemas/pdf-file.schema';

import type { ResolvedAccess } from './file-access';

/** Minimum role a route needs on a file. Each level includes the ones below it: owner > edit > read. */
export enum FileRole {
  /** Any access: Owner, Edit, View, or a share-link Guest. */
  READ = 'read',
  /** Owner or Edit. */
  EDIT = 'edit',
  OWNER = 'owner',
}

/** Where the guard finds the file id on the request, e.g. `{ in: 'body', key: 'fileId' }`. */
export interface FileIdSource {
  in: 'params' | 'body' | 'query';
  key: string;
}

export interface FileRoleOptions {
  /** Where the file id is (default: the `:id` route param). */
  from?: FileIdSource;
  /** Honour a `?shared=<token>` share link. Only the routes that open a file by link opt in. */
  allowShareLink?: boolean;
}

export interface FileRoleRequirement {
  role: FileRole;
  from: FileIdSource;
  allowShareLink: boolean;
}

export type PdfFileDocument = HydratedDocument<PdfFile>;

/** What `FileAccessGuard` attaches to the request after a successful check (read it with `@CurrentFile()`). */
export interface FileContext extends ResolvedAccess {
  file: PdfFileDocument;
}

export interface FileAccessRequest {
  params: Record<string, unknown>;
  body?: Record<string, unknown>;
  query: Record<string, unknown>;
  user?: { _id: string; username: string; accessToken?: AccessTokenIdentity };
  fileContext?: FileContext;
}
