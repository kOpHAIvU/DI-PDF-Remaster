import { FolderRef, LibraryItem } from '../library/library.types';

export type TextStatus = 'ok' | 'empty' | 'failed';
export type SearchIn = 'name' | 'text' | 'notes';
export type SearchSort = 'best' | 'modified' | 'name';
export type SearchOwner = 'any' | 'me' | 'others';

export interface PageText {
  page: number;
  text: string;
}

export interface NoteText {
  page: number;
  author: string | null;
  text: string;
}

/** The parts of the index document that come from MongoDB metadata (a `file.upsert` rewrites only these). */
export interface SearchMetadata {
  fileId: string;
  fileName: string;
  ownerId: string;
  ownerName: string;
  readerIds: string[];
  starredBy: string[];
  folderId: string | null;
  folderPath: string[];
  folderNames: string[];
  tags: string[];
  fileSize: number;
  createdAt: string | null;
  updatedAt: string | null;
  trashed: boolean;
  notes: NoteText[];
}

/** One Elasticsearch document: one file. */
export interface SearchDocument extends SearchMetadata {
  textStatus: TextStatus;
  pages: PageText[];
}

export interface SearchMatch {
  kind: 'text' | 'note';
  page: number;
  /** Notes only. */
  author?: string;
  /** HTML-escaped, with `<mark>` around the matched words. */
  snippet: string;
}

export interface SearchResultItem extends LibraryItem {
  /** Empty for files shared with the caller. */
  folderPath: FolderRef[];
  /** HTML-escaped file name with `<mark>`, or null when the name didn't match. */
  nameHighlight: string | null;
  /** At most 2. */
  matches: SearchMatch[];
  /** `empty`: a scan, only its name and notes were searched. */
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
  /** Capped at `MAX_SEARCH_RESULTS`. */
  total: number;
  counts: SearchCounts;
  nextCursor: string | null;
  didYouMean: string | null;
  /** The Mongo fallback answered: only file names were searched. */
  degraded: boolean;
  tookMs: number;
}

export interface SuggestFile {
  id: string;
  name: string;
  nameHighlight: string;
  ownerId: string;
  ownerName: string;
  /** The caller's own files: their folder path; shared files: empty. */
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

/** What the paging cursor carries: the last hit's sort values and how many were already returned. */
export interface SearchCursor {
  after: (string | number)[];
  seen: number;
}

/** Search options after validation. */
export interface SearchOptions {
  q: string;
  in: SearchIn[];
  owner: SearchOwner;
  folderId?: string;
  modified?: '7d' | '30d' | '1y';
  starred: boolean;
  sort: SearchSort;
  cursor: SearchCursor | null;
}

/** The parts of an Elasticsearch hit the service reads. */
export interface EsInnerHit {
  highlight?: Record<string, string[]>;
  fields?: Record<string, unknown[]>;
}

export interface EsHit {
  _id: string;
  _source?: {
    fileId?: string;
    fileName?: string;
    ownerId?: string;
    ownerName?: string;
    folderPath?: string[];
    textStatus?: string;
  };
  highlight?: Record<string, string[]>;
  inner_hits?: Record<string, { hits: { hits: EsInnerHit[] } }>;
  sort?: (string | number)[];
}

export interface SuggestEntry {
  text: string;
  options: { text: string; score: number }[];
}
