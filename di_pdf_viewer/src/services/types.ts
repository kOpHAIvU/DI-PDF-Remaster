export enum ACCESS {
  OWNER = 'Owner',
  EDIT = 'Edit',
  VIEW = 'View',
  GUEST = 'Guest',
  REMOVE = 'Remove',
}

/** `GET /user/storage`, in bytes. */
export interface StorageUsage {
  used: number;
  limit: number;
}

export interface Profile {
  _id: string;
  gmail: string;
  fullName: string;
  avatar: string;
  accountType: string;
  isActive: boolean;
}

export interface UserSummary {
  _id: string;
  fullName: string;
  gmail: string;
  avatar: string;
}

export interface SharedLink {
  access: string;
  token: string;
  _id: string;
}

export interface SharedUser {
  userId: string;
  access: string;
}

export interface PdfData {
  _id: string;
  url: string;
  ownerId: string;
  access: string;
  fileName: string;
  sharedLink: SharedLink[];
  sharedWith: SharedUser[];
  isPublic: boolean;
  updatedAt: string;
  /** The file has a first-page preview for the Dashboard. */
  hasThumbnail: boolean;
}

/** `GET /pdf-files/:id/sharing` (owner only): what the share dialog needs. */
export interface SharingResponse {
  _id: string;
  fileName: string;
  ownerId: string;
  isPublic: boolean;
  sharedWith: SharedUser[];
  sharedLink: SharedLink[];
}

export interface PdfDetail {
  pdf: PdfData;
  xfdf: string;
}

/** Caller's role on a Recent file (`GET /recent-document`). */
export type RecentAccess = ACCESS.OWNER | ACCESS.EDIT | ACCESS.VIEW;

export type SharingKind = 'private' | 'people' | 'link';

export interface RecentPerson {
  fullName: string;
  avatar: string | null;
}

export interface RecentSharing {
  kind: SharingKind;
  /** People the file is shared with, the owner not counted. */
  peopleCount: number;
  /** The first few of them, for the avatar stack. */
  people: RecentPerson[];
}

export interface RecentDocument {
  fileId: string;
  fileName: string;
  /** Bytes. */
  fileSize: number;
  /** ISO 8601; `null` for an entry written before `openedAt` existed (the row then shows no time). */
  openedAt: string | null;
  access: RecentAccess;
  owner: { id: string } & RecentPerson;
  sharing: RecentSharing;
  thumbnailUrl: string | null;
}

export interface RecentDocumentPage {
  rows: RecentDocument[];
  totalRecords: number;
  totalPages: number;
}

/** Backend envelope: every endpoint answers `{ message, data }`. */
export interface ApiResponse<T> {
  message: string;
  data: T;
}

export type QueryValue = string | number | boolean | null | undefined;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, QueryValue>;
  /** Send the `Authorization: Bearer` header (default true). */
  auth?: boolean;
  signal?: AbortSignal;
  /** Let the request outlive the page (used to flush unsaved work on `pagehide`). Body must stay under 64 KB. */
  keepalive?: boolean;
}

export interface TokenPayload {
  access_token: string;
}

/** `POST /auth/verify-code`: a first activation signs in; opening the link again only says the account is active. */
export type ActivationResult = TokenPayload | { alreadyActive: true };

/** `POST /auth/resend-activation`: where the new link went. */
export interface ActivationResend {
  gmail: string;
}

export interface RegisterPayload {
  fullName: string;
  gmail: string;
  password: string;
}

export interface RecentDocumentResponse {
  totalRecords: number;
  totalPages: number;
  items: RecentDocument[];
}

export interface RecentDocumentQuery {
  page: number;
  limit: number;
  isDesc: boolean;
}

export interface PdfResponse {
  url: string;
  access: string;
  annotation: { xfdf: string };
  file: {
    _id: string;
    ownerId: string;
    fileName: string;
    sharedLink: SharedLink[];
    sharedWith: { userId: string; access: string }[];
    isPublic: boolean;
    updatedAt: string;
    thumbnailPath?: string | null;
  };
}
