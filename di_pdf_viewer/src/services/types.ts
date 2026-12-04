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
}

export interface PdfDetail {
  pdf: PdfData;
  xfdf: string;
}

export interface RecentDocument {
  fileId: string;
  filename: string;
  ownerId: string;
  ownerName: string;
  avatar: string;
  date: string;
  time: string;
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
  returnData: {
    recent: { date: string };
    pdf: { _id: string; fileName: string };
    user: { _id: string; fullName: string; avatar: string };
  }[];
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
  };
}
