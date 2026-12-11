import type { StoredAnnotation } from '~/lib/pdf-engine/types';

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
  annotations: StoredAnnotation[];
}

/** One change in `PUT /annotations/:pdfId/batch`. `baseVersion` is the version last seen, 0 for a new one. */
export type AnnotationOp =
  | { type: 'upsert'; annotation: Omit<StoredAnnotation, 'version'>; baseVersion: number }
  | { type: 'delete'; annotationId: string; baseVersion: number };

/** One op's outcome: saved at `version`, or 409 (stale) with the row as the server has it. */
export type AnnotationOpResult =
  | { annotationId: string; status: 200; version: number }
  | { annotationId: string; status: 409; version: number; current: StoredAnnotation | null };

/** A saved op as collaborators receive it. */
export type SavedAnnotationOp =
  { type: 'upsert'; annotation: StoredAnnotation } | { type: 'delete'; id: string; version: number };

/** Socket `annotations:changed`, sent by the server after a saved batch. */
export interface AnnotationsChangedEvent {
  pdfId: string;
  ops: SavedAnnotationOp[];
  by: string | null;
}

export interface AnnotationRequestOptions {
  shared?: string | null;
  /** Our socket id, so the server doesn't send our own save back to us. */
  socketId?: string | null;
  keepalive?: boolean;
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
  /** Extra request headers. */
  headers?: Record<string, string>;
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
  annotations: StoredAnnotation[];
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

/** One file of any Dashboard list: the Recent row plus its folder and whether the caller starred it. */
export interface LibraryItem extends RecentDocument {
  /** Present on every list since the folders release; `null` is the "My documents" root. */
  folderId?: string | null;
  starred?: boolean;
}

export interface LibraryPage {
  rows: LibraryItem[];
  totalRecords: number;
  totalPages: number;
}

export interface LibraryResponse {
  items: LibraryItem[];
  totalRecords: number;
  totalPages: number;
}

export type ListSort = 'name' | 'opened' | 'size' | 'added' | 'modified';
export type SortOrder = 'asc' | 'desc';
export type ModifiedWindow = '7d' | '30d' | '1y';
export type OwnerFilter = 'any' | 'me' | 'others';

export interface ListQuery {
  page: number;
  limit: number;
  sort: ListSort;
  order: SortOrder;
  modified?: ModifiedWindow;
  owner?: OwnerFilter;
}

export interface FolderRef {
  id: string;
  name: string;
}

/** `GET /library/counts`: the sidebar badges (Recent has none). */
export interface LibraryCounts {
  myFiles: number;
  shared: number;
  starred: number;
  trash: number;
}

/** Mirrors `FOLDER_COLORS` in the backend's `library.constants.ts`. */
export type FolderColor = 'default' | 'teal' | 'amber' | 'rose' | 'grey';

export interface FolderNode extends FolderRef {
  parentId: string | null;
  fileCount: number;
  color: FolderColor;
}

export interface FolderContents extends LibraryResponse {
  folder: (FolderRef & { parentId: string | null; depth: number }) | null;
  breadcrumbs: FolderRef[];
  folders: FolderNode[];
}

export interface MoveItemsPayload {
  fileIds: string[];
  folderIds: string[];
  targetFolderId: string | null;
}

export interface MoveResult {
  movedFileIds: string[];
  movedFolderIds: string[];
  target: FolderRef | null;
}

export type TrashKind = 'file' | 'folder';

export interface TrashItem {
  kind: TrashKind;
  id: string;
  name: string;
  trashedAt: string;
  purgeAt: string;
  size: number;
  fileCount: number;
  location: FolderRef[];
}

export interface TrashSelection {
  fileIds: string[];
  folderIds: string[];
}

export interface RestoredItem {
  kind: TrashKind;
  id: string;
  name: string;
  folderId: string | null;
  toRoot: boolean;
}

export type SearchIn = 'name' | 'text' | 'notes';
export type SearchSort = 'best' | 'modified' | 'name';
export type TextStatus = 'ok' | 'empty' | 'failed';

export interface SearchMatch {
  kind: 'text' | 'note';
  page: number;
  author?: string;
  /** HTML-escaped, with `<mark>` only. Render with `Highlighted`. */
  snippet: string;
}

export interface SearchResultItem extends LibraryItem {
  folderPath: FolderRef[];
  nameHighlight: string | null;
  matches: SearchMatch[];
  textStatus: TextStatus | null;
}

export interface SearchCounts {
  names: number;
  text: number;
  notes: number;
  owner: { me: number; others: number };
}

export interface SearchResponse {
  items: SearchResultItem[];
  total: number;
  counts: SearchCounts;
  nextCursor: string | null;
  didYouMean: string | null;
  degraded: boolean;
  tookMs: number;
}

export interface SearchFilters {
  q: string;
  in: SearchIn[];
  owner: OwnerFilter;
  modified?: ModifiedWindow | 'thisYear';
  folderId?: string;
  starred: boolean;
  sort: SearchSort;
}

export interface SuggestFile {
  id: string;
  name: string;
  nameHighlight: string;
  ownerId: string;
  ownerName: string;
  folderPath: FolderRef[];
}

export interface SuggestFolder extends FolderRef {
  fileCount: number;
  path: FolderRef[];
}

export interface SuggestResponse {
  files: SuggestFile[];
  folders: SuggestFolder[];
  degraded: boolean;
}

/** One annotation's change in a history entry (`di_pdf_backend` `HistoryChange`). */
export interface HistoryChange {
  revisionId: string;
  annotationId: string;
  type: 'create' | 'update' | 'delete' | 'restore';
  page: number;
  /** Engine subtype: "highlight", "ink", "text" (a note)… */
  subtype: string | null;
}

/** One line of the History timeline: consecutive saves by one person within 10 minutes. */
export interface HistoryEntry {
  id: string;
  userId: string | null;
  userName: string | null;
  from: string;
  to: string;
  counts: { created: number; updated: number; deleted: number; restored: number };
  kinds: string[];
  pages: number[];
  batchIds: string[];
  changes: HistoryChange[];
}

/** `GET /annotations/:id/history`. */
export interface HistoryPage {
  entries: HistoryEntry[];
  nextCursor: string | null;
}

/** `POST /annotations/:id/history/restore`: a whole version, or one annotation. */
export type RestoreTarget = { entryId: string } | { revisionId: string };

/** One input of a merge, in output order (`di_pdf_backend` `MergePartDto`). `pages`: `1-3, 5, 8-`; all when left out. */
export type MergePart =
  | { source: 'file'; fileId: string; shared?: string; pages?: string }
  | { source: 'upload'; index: number; pages?: string };

export interface MergePlan {
  name: string;
  parts: MergePart[];
}

/** What `POST /pdf-files/merge` answers: the new file, like an upload. */
export interface MergeResult {
  newPdfFile: { _id: string; fileName: string };
}

/** The body of a merge error that concerns one input: which one, and its page count for a bad range. */
export interface MergeErrorBody {
  message?: string;
  part?: number;
  pageCount?: number;
}

/** Kinds of notification (`di_pdf_backend` `NotificationType`). */
export type NotificationType =
  | 'file.shared'
  | 'file.access_changed'
  | 'file.access_removed'
  | 'annotation.mention'
  | 'annotation.activity'
  | 'file.first_open'
  | 'trash.expiring'
  | 'security.sign_in'
  | 'security.password_changed';

/** Tabs of the dropdown and the Notifications page. */
export type NotificationFilter = 'all' | 'unread' | 'mentions' | 'sharing' | 'activity';

export interface NotificationActor {
  id: string;
  /** `null` when the account was deleted: shown as "A former user". */
  name: string | null;
  avatar: string | null;
}

export interface NotificationPayload {
  access?: string;
  previousAccess?: string;
  fileName?: string;
  page?: number;
  annotationId?: string;
  count?: number;
  days?: number;
  device?: string;
  /** Start of the note that mentions the reader. */
  quote?: string;
  /** Sign-in method of a new sign-in: `password` or `google`. */
  method?: string;
  fileNames?: string[];
}

/** One notification. The server sends facts; the text is built here, in the reader's language. */
export interface AppNotification {
  id: string;
  type: NotificationType;
  actors: NotificationActor[];
  file: { id: string; name: string } | null;
  payload: NotificationPayload;
  read: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationPage {
  items: AppNotification[];
  nextCursor: string | null;
  total: number;
}

export interface NotificationQuery {
  filter?: NotificationFilter;
  fileId?: string;
  cursor?: string;
}

export interface NotificationFileOption {
  id: string;
  name: string;
}

/** `notification:read`: rows read or unread in another tab or device. */
export interface NotificationReadEvent {
  ids: string[];
  read: boolean;
}

export interface NotificationChannel {
  inApp: boolean;
  email: boolean;
}

export type EmailFrequency = 'instant' | 'daily' | 'weekly' | 'urgent_only';

/** `GET /notifications/preferences` (defaults filled in). */
export interface NotificationPreferences {
  channels: Record<NotificationType, NotificationChannel>;
  /** Types that can't be turned off (security). */
  locked: NotificationType[];
  emailFrequency: EmailFrequency;
  /** Local hour (0–23) of the daily or weekly summary. */
  summaryHour: number;
  timeZone: string;
  skipEmailWhenOpen: boolean;
  mutedFiles: string[];
  language: string;
}

export type NotificationPreferencesUpdate = Partial<
  Pick<NotificationPreferences, 'channels' | 'emailFrequency' | 'summaryHour' | 'timeZone' | 'skipEmailWhenOpen'>
>;

/** Someone who can open a file, for the @mention picker. */
export interface FilePerson {
  id: string;
  fullName: string;
  avatar: string | null;
}
