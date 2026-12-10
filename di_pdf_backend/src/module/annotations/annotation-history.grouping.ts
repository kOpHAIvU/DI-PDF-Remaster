import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';

import { HistoryChange, HistoryEntry, LogPosition, RevisionRecord } from './annotation-history.types';
import { INVALID_HISTORY_CURSOR } from './annotations.constants';

const COUNT_KEY = { create: 'created', update: 'updated', delete: 'deleted', restore: 'restored' } as const;

const emptyEntry = (revision: RevisionRecord): HistoryEntry => ({
  id: revision._id.toString(),
  userId: revision.userId,
  userName: revision.userName,
  from: revision.createdAt.toISOString(),
  to: revision.createdAt.toISOString(),
  counts: { created: 0, updated: 0, deleted: 0, restored: 0 },
  kinds: [],
  pages: [],
  batchIds: [],
  changes: [],
});

/**
 * Builds timeline entries from revisions read newest first (plan 7.3). A batch (one save) is never split; consecutive
 * batches by the same person join one entry while each starts within `groupMs` of the previous one's end. `base`
 * revisions are left out: they are history from before the log began. Each entry lists the newest change of each
 * annotation it touched.
 */
export function groupEntries(revisions: RevisionRecord[], groupMs: number): HistoryEntry[] {
  const entries: HistoryEntry[] = [];
  let current: HistoryEntry | null = null;
  let seen = new Set<string>();

  for (const revision of revisions) {
    if (revision.type === 'base') continue;
    const sameBatch = current?.batchIds.includes(revision.batchId);
    const joins =
      current &&
      (sameBatch ||
        (current.userId === revision.userId &&
          new Date(current.from).getTime() - revision.createdAt.getTime() <= groupMs));
    if (!joins || !current) {
      current = emptyEntry(revision);
      seen = new Set();
      entries.push(current);
    }
    const entry: HistoryEntry = current;
    entry.from = revision.createdAt.toISOString();
    if (!entry.batchIds.includes(revision.batchId)) entry.batchIds.push(revision.batchId);
    entry.counts[COUNT_KEY[revision.type]] += 1;
    if (revision.subtype && !entry.kinds.includes(revision.subtype)) entry.kinds.push(revision.subtype);
    if (!entry.pages.includes(revision.page)) entry.pages.push(revision.page);
    if (seen.has(revision.annotationId)) continue;
    seen.add(revision.annotationId);
    const change: HistoryChange = {
      revisionId: revision._id.toString(),
      annotationId: revision.annotationId,
      type: revision.type,
      page: revision.page,
      subtype: revision.subtype,
    };
    entry.changes.push(change);
  }
  for (const entry of entries) entry.pages.sort((a, b) => a - b);
  return entries;
}

/** `<ms>_<objectId>`: the oldest revision a page of entries reached. */
export const encodeCursor = (position: LogPosition) => `${position.createdAt.getTime()}_${position.id.toString()}`;

export function decodeCursor(cursor: string): LogPosition {
  const [ms, id] = cursor.split('_');
  const time = Number(ms);
  if (!Number.isFinite(time) || !id || !Types.ObjectId.isValid(id)) {
    throw new BadRequestException(INVALID_HISTORY_CURSOR);
  }
  return { createdAt: new Date(time), id: new Types.ObjectId(id) };
}

/** Mongo filter for revisions strictly older than `position` in the log's order (time, then id). */
export const olderThan = ({ createdAt, id }: LogPosition) => ({
  $or: [{ createdAt: { $lt: createdAt } }, { createdAt, _id: { $lt: id } }],
});

/** Mongo filter for revisions at or before `position`. */
export const atOrBefore = ({ createdAt, id }: LogPosition) => ({
  $or: [{ createdAt: { $lt: createdAt } }, { createdAt, _id: { $lte: id } }],
});
