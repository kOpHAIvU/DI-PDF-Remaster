import { Types } from 'mongoose';

import { AccessLevel, PdfFile } from '../pdf-files/schemas/pdf-file.schema';

export type RecentAccess = 'Owner' | AccessLevel.EDIT | AccessLevel.VIEW;

export type SharingKind = 'private' | 'people' | 'link';

export interface PublicPerson {
  fullName: string;
  avatar: string | null;
}

export interface RecentSharing {
  kind: SharingKind;
  /** `sharedWith.length`: the people the file is shared with, the owner not counted. */
  peopleCount: number;
  people: PublicPerson[];
}

/** One row of `GET /recent-document`. Built field by field: never spread a database document into it. */
export interface RecentDocumentItem {
  fileId: string;
  fileName: string;
  /** Bytes. */
  fileSize: number;
  /** ISO 8601. */
  openedAt: string | null;
  access: RecentAccess;
  owner: { id: string } & PublicPerson;
  sharing: RecentSharing;
  /** Presigned, same lifetime as the download URL. */
  thumbnailUrl: string | null;
}

export interface RecentDocumentList {
  items: RecentDocumentItem[];
  totalRecords: number;
  totalPages: number;
}

export type RecentFile = Pick<
  PdfFile,
  'fileName' | 'fileSize' | 'ownerId' | 'isPublic' | 'sharedWith' | 'sharedLink' | 'thumbnailPath'
> & { _id: Types.ObjectId };

export interface RecentUser {
  _id: Types.ObjectId;
  fullName?: string | null;
  avatar?: string | null;
}

export interface RecentItemSource {
  file: RecentFile;
  openedAt: Date | null | undefined;
  access: RecentAccess;
  owner: RecentUser | undefined;
  people: RecentUser[];
  thumbnailUrl: string | null;
}

export interface RecentPage {
  entries: { fileId: Types.ObjectId; openedAt?: Date | null }[];
  total: { count: number }[];
}
