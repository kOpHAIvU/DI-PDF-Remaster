import { Types } from 'mongoose';

import { StoredAnnotation } from './annotations.types';

export const REVISION_TYPES = ['base', 'create', 'update', 'delete', 'restore'] as const;
export type RevisionType = (typeof REVISION_TYPES)[number];

/** A revision as read back, with its id and time. */
export interface RevisionRecord {
  _id: Types.ObjectId;
  pdfId: string;
  annotationId: string;
  version: number;
  type: RevisionType;
  page: number;
  data: unknown;
  resources: Record<string, string>;
  order: number;
  subtype: string | null;
  userId: string | null;
  userName: string | null;
  batchId: string;
  createdAt: Date;
}

/** What one applied op adds to the history; the batch fills in who and when. */
export interface RevisionDraft {
  annotationId: string;
  version: number;
  type: Exclude<RevisionType, 'base'>;
  page: number;
  data: unknown;
  resources: Record<string, string>;
  order: number;
  subtype: string | null;
}

/** One annotation's change inside a history entry. */
export interface HistoryChange {
  revisionId: string;
  annotationId: string;
  type: Exclude<RevisionType, 'base'>;
  page: number;
  subtype: string | null;
}

/**
 * One line of the timeline (plan 7.3): consecutive saves by one person within `HISTORY_GROUP_MS`. `id` is its newest
 * revision, which the state and restore routes take.
 */
export interface HistoryEntry {
  id: string;
  userId: string | null;
  userName: string | null;
  /** ISO times of its oldest and newest change. */
  from: string;
  to: string;
  counts: { created: number; updated: number; deleted: number; restored: number };
  /** Engine subtypes it touched, and pages (1-based), each once. */
  kinds: string[];
  pages: number[];
  batchIds: string[];
  /** The newest change of each annotation it touched. */
  changes: HistoryChange[];
}

export interface HistoryPage {
  entries: HistoryEntry[];
  /** Pass back as `cursor` for older entries; null at the end. */
  nextCursor: string | null;
}

/** Every annotation right after an entry. */
export interface HistoryState {
  rows: StoredAnnotation[];
}

/** Where a revision sits in the log: newest first by time, then id. */
export interface LogPosition {
  createdAt: Date;
  id: Types.ObjectId;
}
