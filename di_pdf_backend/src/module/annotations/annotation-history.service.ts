import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';

import { atOrBefore, decodeCursor, encodeCursor, groupEntries, olderThan } from './annotation-history.grouping';
import { HistoryPage, HistoryState, LogPosition, RevisionDraft, RevisionRecord } from './annotation-history.types';
import {
  HISTORY_ENTRY_NOT_FOUND,
  HISTORY_FETCH_CHUNK,
  HISTORY_GROUP_MS,
  HISTORY_MAX_REVISIONS,
  HISTORY_NEWEST_FIRST,
  SHA256_PATTERN,
} from './annotations.constants';
import { annotationSubtype, revisionToStored, toStored } from './annotations.mapper';
import { StoredAnnotation } from './annotations.types';
import { AnnotationRevision } from './schemas/annotation-revision.schema';
import { Annotation } from './schemas/annotation.schema';

/**
 * A file's annotation history (plan 7.3): an append-only log of every applied op, the timeline built from it, and
 * the annotations as they were after any entry. The rows themselves stay in `annotations`; this never changes them.
 */
@Injectable()
export class AnnotationHistoryService {
  constructor(
    @InjectModel(AnnotationRevision.name)
    private readonly revisionModel: Model<AnnotationRevision>,
    @InjectModel(Annotation.name)
    private readonly annotationModel: Model<Annotation>,
  ) {}

  /**
   * Before the first recorded change to a row that predates the history, keeps the row as it was, so earlier
   * versions can still show it. Dated at its last change, before anything the log holds.
   */
  async keepBase(pdfId: string, annotationId: string) {
    if (await this.revisionModel.exists({ pdfId, annotationId })) return;
    const row = await this.annotationModel
      .findOne({ pdfId, annotationId })
      .lean<Annotation & { updatedAt?: Date; createdAt?: Date }>();
    if (!row || row.deletedAt) return;
    const stored = toStored(row);
    await this.revisionModel.create({
      pdfId,
      annotationId,
      version: row.version,
      type: 'base',
      page: row.page,
      data: row.data,
      resources: stored.resources,
      resourceHashes: row.resourceHashes ?? [],
      order: stored.order,
      subtype: annotationSubtype(row.data),
      userId: row.updatedBy,
      userName: null,
      batchId: `base-${annotationId}`,
      createdAt: row.updatedAt ?? row.createdAt ?? new Date(0),
    });
  }

  /** Writes one save's ops; all share `batchId` and one time. Then trims the file's log to its limit. */
  async record(
    pdfId: string,
    drafts: RevisionDraft[],
    who: { userId: string | null; userName: string | null; batchId: string },
  ) {
    if (drafts.length === 0) return;
    const createdAt = new Date();
    await this.revisionModel.insertMany(
      drafts.map((draft) => ({
        pdfId,
        ...draft,
        resourceHashes: Object.values(draft.resources).filter((hash) => SHA256_PATTERN.test(hash)),
        ...who,
        createdAt,
      })),
    );
    await this.trim(pdfId);
  }

  private async trim(pdfId: string) {
    const count = await this.revisionModel.countDocuments({ pdfId });
    if (count <= HISTORY_MAX_REVISIONS) return;
    const oldest = await this.revisionModel
      .find({ pdfId }, { _id: 1 })
      .sort({ createdAt: 1, _id: 1 })
      .limit(count - HISTORY_MAX_REVISIONS)
      .lean<{ _id: Types.ObjectId }[]>();
    await this.revisionModel.deleteMany({ _id: { $in: oldest.map((item) => item._id) } });
  }

  /** Entries newest first, `limit` at a time. `cursor` comes from the previous page. */
  async list(pdfId: string, limit: number, cursor?: string): Promise<HistoryPage> {
    const revisions: RevisionRecord[] = [];
    let position = cursor ? decodeCursor(cursor) : null;

    // Read until the page's last entry is known to be complete: a later entry has started, or the log ended.
    for (;;) {
      const chunk = await this.revisionModel
        .find({ pdfId, type: { $ne: 'base' }, ...(position ? olderThan(position) : {}) })
        .sort(HISTORY_NEWEST_FIRST)
        .limit(HISTORY_FETCH_CHUNK)
        .lean<RevisionRecord[]>();
      revisions.push(...chunk);
      const ended = chunk.length < HISTORY_FETCH_CHUNK;
      const entries = groupEntries(revisions, HISTORY_GROUP_MS);
      if (entries.length > limit || ended) {
        const page = entries.slice(0, limit);
        const more = entries.length > limit;
        const last = page[page.length - 1];
        // The oldest revision of the page's last entry: the next page starts below it.
        const lastRevision =
          last && [...revisions].reverse().find((revision) => last.batchIds.includes(revision.batchId));
        return {
          entries: page,
          nextCursor:
            more && lastRevision ? encodeCursor({ createdAt: lastRevision.createdAt, id: lastRevision._id }) : null,
        };
      }
      const oldest = chunk[chunk.length - 1];
      position = { createdAt: oldest.createdAt, id: oldest._id };
    }
  }

  /** The revision an entry or a single restore names, in this file. */
  async findRevision(pdfId: string, revisionId: string) {
    if (!Types.ObjectId.isValid(revisionId)) throw new NotFoundException(HISTORY_ENTRY_NOT_FOUND);
    const revision = await this.revisionModel
      .findOne({ _id: new Types.ObjectId(revisionId), pdfId })
      .lean<RevisionRecord>();
    if (!revision) throw new NotFoundException(HISTORY_ENTRY_NOT_FOUND);
    return revision;
  }

  /**
   * Every annotation as it was right after an entry: the latest revision of each at or before it, without deletes,
   * plus live rows the log never saw change (they were there all along).
   */
  async stateAt(pdfId: string, entryId: string): Promise<HistoryState> {
    const entry = await this.findRevision(pdfId, entryId);
    const position: LogPosition = { createdAt: entry.createdAt, id: entry._id };
    const latest = await this.revisionModel.aggregate<{ revision: RevisionRecord }>([
      { $match: { pdfId, ...atOrBefore(position) } },
      { $sort: HISTORY_NEWEST_FIRST },
      { $group: { _id: '$annotationId', revision: { $first: '$$ROOT' } } },
    ]);
    const logged: string[] = await this.revisionModel.distinct('annotationId', { pdfId });
    const untouched = await this.annotationModel
      .find({ pdfId, annotationId: { $exists: true, $nin: logged }, deletedAt: null })
      .lean<Annotation[]>();

    const rows: StoredAnnotation[] = [
      ...untouched.map(toStored),
      ...latest
        .map(({ revision }) => revision)
        .filter((revision) => revision.type !== 'delete')
        .map(revisionToStored),
    ];
    return { rows: rows.sort((a, b) => a.page - b.page || a.order - b.order) };
  }

  /** The annotation a single restore brings back: the revision itself, or for a delete the last state before it. */
  async rowToRestore(pdfId: string, revisionId: string): Promise<StoredAnnotation | null> {
    const revision = await this.findRevision(pdfId, revisionId);
    if (revision.type !== 'delete') return revisionToStored(revision);
    const before = await this.revisionModel
      .findOne({
        pdfId,
        annotationId: revision.annotationId,
        type: { $ne: 'delete' },
        ...olderThan({ createdAt: revision.createdAt, id: revision._id }),
      })
      .sort(HISTORY_NEWEST_FIRST)
      .lean<RevisionRecord>();
    return before ? revisionToStored(before) : null;
  }

  /** Whether any revision of the file names this resource: old versions may show an image no live row uses. */
  async namesResource(pdfId: string, hash: string) {
    return !!(await this.revisionModel.exists({ pdfId, resourceHashes: hash }));
  }
}
