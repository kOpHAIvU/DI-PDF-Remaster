import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash } from 'crypto';
import { Model, Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

import { AwsService } from '@/aws/aws.service';
import { PdfCollabGateway } from '@/common/gateway/gateway.module';

import { AnnotationHistoryService } from './annotation-history.service';
import { HistoryPage, HistoryState, RevisionDraft } from './annotation-history.types';
import {
  DUPLICATE_KEY,
  HISTORY_DEFAULT_LIMIT,
  INVALID_OP,
  NOTHING_TO_RESTORE,
  NO_RESOURCE_UPLOADED,
  RESOURCE_NOT_FOUND,
  RESOURCE_PREFIX,
  RESTORE_TARGET_REQUIRED,
  SHA256_PATTERN,
} from './annotations.constants';
import { annotationSubtype, noteText, sameContent, toStored } from './annotations.mapper';
import { BatchResult, SavedOp, StoredAnnotation } from './annotations.types';
import { PdfFileDocument } from '../pdf-files/file-access.types';
import { AnnotationOpDto, BatchAnnotationsDto } from './dto/batch-annotations.dto';
import { HistoryQueryDto, RestoreHistoryDto } from './dto/history.dto';
import { Annotation } from './schemas/annotation.schema';
import { findMentions } from '../notifications/mentions';
import { MENTION_QUOTE_LENGTH } from '../notifications/notifications.constants';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationType } from '../notifications/schemas/notification.schema';
import { filePeople } from '../pdf-files/file-people';
import { SearchIndexQueue } from '../search/search-queue.service';
import { User } from '../user/schemas/user.schema';

@Injectable()
export class AnnotationsService {
  constructor(
    @InjectModel(Annotation.name)
    private readonly annotationModel: Model<Annotation>,
    private readonly awsService: AwsService,
    private readonly gateway: PdfCollabGateway,
    private readonly searchQueue: SearchIndexQueue,
    private readonly history: AnnotationHistoryService,
    @InjectModel(User.name)
    private readonly userModel: Model<User>,
    private readonly notifications: NotificationsService,
  ) {}

  /** Any access (checked by `FileAccessGuard`). The file's live annotations; old XFDF documents are skipped. */
  async list(file: PdfFileDocument): Promise<StoredAnnotation[]> {
    const rows = await this.annotationModel
      .find({ pdfId: file._id.toString(), annotationId: { $exists: true }, deletedAt: null })
      .lean<Annotation[]>();
    return rows.map(toStored);
  }

  /**
   * Owner or Edit (checked by `FileAccessGuard`). Applies each op only if the row is still at `baseVersion`; a stale
   * op is answered 409 with the row as it is now, and the others still apply. Saved ops go to collaborators.
   */
  async batch(file: PdfFileDocument, dto: BatchAnnotationsDto, userId: string | null, socketId: string | null) {
    const previousNotes = await this.previousNotes(file._id.toString(), dto.ops);
    const outcome = await this.applyBatch(file._id.toString(), dto.ops, userId, socketId, false);
    if (userId) await this.notifyAnnotations(file, dto.ops, outcome.results, userId, previousNotes);
    return outcome;
  }

  /**
   * The note text, before this batch, of each annotation the batch writes a mention into, so only people newly
   * mentioned are told (editing a note that already mentions someone doesn't tell them again).
   */
  private async previousNotes(pdfId: string, ops: AnnotationOpDto[]) {
    const ids = ops
      .filter((op) => op.type === 'upsert' && op.baseVersion > 0 && noteText(op.annotation?.data)?.includes('@'))
      .map((op) => op.annotation!.id);
    if (!ids.length) return new Map<string, string | null>();
    const rows = await this.annotationModel
      .find({ pdfId, annotationId: { $in: ids } })
      .select('annotationId data')
      .lean<Pick<Annotation, 'annotationId' | 'data'>[]>();
    return new Map(rows.map((row) => [row.annotationId, noteText(row.data)]));
  }

  /**
   * After a save: the owner hears about new annotations (grouped per file and hour, R14), and people newly
   * @mentioned in a note who can open the file are told right away (R16).
   */
  private async notifyAnnotations(
    file: PdfFileDocument,
    ops: AnnotationOpDto[],
    results: BatchResult[],
    userId: string,
    previousNotes: Map<string, string | null>,
  ) {
    const saved = new Set(results.filter((result) => result.status === 200).map((result) => result.annotationId));
    const upserts = ops.filter((op) => op.type === 'upsert' && op.annotation && saved.has(op.annotation.id));

    const created = upserts.filter((op) => op.baseVersion === 0).length;
    if (created) {
      await this.notifications.notify({
        type: NotificationType.ANNOTATION_ACTIVITY,
        actorId: userId,
        recipients: [file.ownerId],
        fileId: file._id,
        payload: { count: created },
        group: true,
      });
    }

    const withMentions = upserts.filter((op) => noteText(op.annotation!.data)?.includes('@'));
    if (!withMentions.length) return;
    const people = await filePeople(file, this.userModel);
    for (const op of withMentions) {
      const annotation = op.annotation!;
      const text = noteText(annotation.data) ?? '';
      const before = new Set(findMentions(previousNotes.get(annotation.id), people));
      const mentioned = findMentions(text, people).filter((id) => !before.has(id));
      if (!mentioned.length) continue;
      await this.notifications.notify({
        type: NotificationType.ANNOTATION_MENTION,
        actorId: userId,
        recipients: mentioned,
        fileId: file._id,
        payload: { page: annotation.page, annotationId: annotation.id, quote: text.slice(0, MENTION_QUOTE_LENGTH) },
      });
    }
  }

  /**
   * Applies ops one by one, records each applied one in the history (one batch id for the lot), and tells the room.
   * A restore is recorded as `restore` and sent to everyone, the restorer's own client included.
   */
  private async applyBatch(
    pdfId: string,
    ops: AnnotationOpDto[],
    userId: string | null,
    socketId: string | null,
    restoring: boolean,
  ) {
    const results: BatchResult[] = [];
    const saved: SavedOp[] = [];
    const revisions: RevisionDraft[] = [];

    for (const op of ops) {
      const result = await this.applyOp(pdfId, op, userId);
      results.push(result.result);
      if (result.saved) saved.push(result.saved);
      if (result.revision) revisions.push(restoring ? { ...result.revision, type: 'restore' } : result.revision);
    }

    const batchId = uuidv4();
    if (revisions.length > 0) {
      const userName = await this.nameOf(userId);
      await this.history.record(pdfId, revisions, { userId, userName, batchId });
    }
    if (saved.length > 0) {
      this.gateway.emitAnnotationsChanged({ pdfId, ops: saved, by: socketId });
      this.gateway.emitHistoryChanged(pdfId);
      // Notes are searchable: re-index them, debounced.
      void this.searchQueue.notesChanged(pdfId);
    }
    return { results, batchId };
  }

  private async nameOf(userId: string | null) {
    if (!userId || !Types.ObjectId.isValid(userId)) return null;
    const user = await this.userModel.findById(userId, { fullName: 1 }).lean<{ fullName?: string }>();
    return user?.fullName ?? null;
  }

  private async applyOp(
    pdfId: string,
    op: AnnotationOpDto,
    userId: string | null,
  ): Promise<{ result: BatchResult; saved?: SavedOp; revision?: RevisionDraft }> {
    const annotationId = op.type === 'upsert' ? op.annotation?.id : op.annotationId;
    if (!annotationId) throw new BadRequestException(INVALID_OP);
    const filter = { pdfId, annotationId, version: op.baseVersion };
    // A row from before the history began keeps its old state, so earlier versions still show it.
    if (op.baseVersion > 0) await this.history.keepBase(pdfId, annotationId);

    try {
      if (op.type === 'upsert' && op.annotation) {
        const { page, data, resources, order } = op.annotation;
        const hashes = Object.values(resources).filter((hash) => SHA256_PATTERN.test(hash));
        const ordered = order === undefined ? {} : { order };
        const row = await this.annotationModel
          .findOneAndUpdate(
            filter,
            {
              $set: { page, data, resources, resourceHashes: hashes, updatedBy: userId, deletedAt: null, ...ordered },
              $inc: { version: 1 },
            },
            // A new annotation (base 0) is inserted; an existing one at another version makes this insert collide.
            { new: true, upsert: op.baseVersion === 0 },
          )
          .lean<Annotation>();
        if (row) {
          const stored = toStored(row);
          return {
            result: { annotationId, status: 200, version: row.version },
            saved: { type: 'upsert', annotation: stored },
            revision: {
              annotationId,
              version: row.version,
              type: op.baseVersion === 0 ? 'create' : 'update',
              page: stored.page,
              data: stored.data,
              resources: stored.resources,
              order: stored.order,
              subtype: annotationSubtype(stored.data),
            },
          };
        }
      } else {
        const row = await this.annotationModel
          .findOneAndUpdate(
            filter,
            { $set: { updatedBy: userId, deletedAt: new Date() }, $inc: { version: 1 } },
            { new: true },
          )
          .lean<Annotation>();
        if (row) {
          const stored = toStored(row);
          return {
            result: { annotationId, status: 200, version: row.version },
            saved: { type: 'delete', id: annotationId, version: row.version },
            revision: {
              annotationId,
              version: row.version,
              type: 'delete',
              page: stored.page,
              data: null,
              resources: {},
              order: stored.order,
              subtype: annotationSubtype(stored.data),
            },
          };
        }
        // Deleting what was never saved is a no-op.
        if (op.baseVersion === 0 && !(await this.annotationModel.exists({ pdfId, annotationId }))) {
          return { result: { annotationId, status: 200, version: 0 } };
        }
      }
    } catch (error) {
      if ((error as { code?: number }).code !== DUPLICATE_KEY) throw error;
    }

    const current = await this.annotationModel.findOne({ pdfId, annotationId }).lean<Annotation>();
    return {
      result: {
        annotationId,
        status: 409,
        version: current?.version ?? 0,
        current: current && !current.deletedAt ? toStored(current) : null,
      },
    };
  }

  /**
   * Owner or Edit (checked by `FileAccessGuard`). Stores an image once, under its SHA-256, and answers the hash for
   * rows to name. The bytes are the multer upload, already size-limited.
   */
  async uploadResource(resource: Express.Multer.File | undefined) {
    if (!resource?.buffer) throw new BadRequestException(NO_RESOURCE_UPLOADED);
    const hash = createHash('sha256').update(resource.buffer).digest('hex');
    await this.awsService.uploadFile(`${RESOURCE_PREFIX}${hash}`, resource.buffer, resource.mimetype);
    return { hash };
  }

  /**
   * Any access (checked by `FileAccessGuard`). A resource's bytes, only when one of the file's rows, or one of its
   * history revisions (an image on an older version), names it.
   */
  async readResource(file: PdfFileDocument, hash: string) {
    if (!SHA256_PATTERN.test(hash)) throw new NotFoundException(RESOURCE_NOT_FOUND);
    const pdfId = file._id.toString();
    const used =
      (await this.annotationModel.exists({ pdfId, resourceHashes: hash })) ||
      (await this.history.namesResource(pdfId, hash));
    if (!used) throw new NotFoundException(RESOURCE_NOT_FOUND);
    return await this.awsService.getFile(`${RESOURCE_PREFIX}${hash}`);
  }

  /** Owner or Edit (checked by `FileAccessGuard`). The timeline, newest first (plan 7.3). */
  async listHistory(file: PdfFileDocument, query: HistoryQueryDto): Promise<HistoryPage> {
    return await this.history.list(file._id.toString(), query.limit ?? HISTORY_DEFAULT_LIMIT, query.cursor);
  }

  /** Owner or Edit. Every annotation as it was right after an entry, for a read-only preview. */
  async historyState(file: PdfFileDocument, entryId: string): Promise<HistoryState> {
    return await this.history.stateAt(file._id.toString(), entryId);
  }

  /**
   * Owner or Edit. Restores the whole set to how it was after an entry (`entryId`), or one annotation to one of its
   * revisions (`revisionId`; a deleted one comes back as it was before it was deleted). The ops are worked out
   * against the rows as they are now, so there is no conflict to answer; they are saved as one `restore` batch,
   * which is itself in the history and can be restored away.
   */
  async restore(file: PdfFileDocument, dto: RestoreHistoryDto, userId: string | null) {
    const pdfId = file._id.toString();
    const current = new Map(
      (await this.annotationModel.find({ pdfId, annotationId: { $exists: true } }).lean<Annotation[]>()).map((row) => [
        row.annotationId,
        row,
      ]),
    );

    let target: StoredAnnotation[];
    let removeOthers = false;
    if (dto.entryId) {
      target = (await this.history.stateAt(pdfId, dto.entryId)).rows;
      removeOthers = true;
    } else if (dto.revisionId) {
      const row = await this.history.rowToRestore(pdfId, dto.revisionId);
      target = row ? [row] : [];
    } else {
      throw new BadRequestException(RESTORE_TARGET_REQUIRED);
    }

    const ops: AnnotationOpDto[] = [];
    const wanted = new Set(target.map((row) => row.id));
    for (const row of target) {
      const now = current.get(row.id);
      if (now && !now.deletedAt && sameContent(toStored(now), row)) continue;
      ops.push({
        type: 'upsert',
        annotation: { id: row.id, page: row.page, data: row.data, resources: row.resources, order: row.order },
        baseVersion: now?.version ?? 0,
      });
    }
    if (removeOthers) {
      for (const now of current.values()) {
        if (now.deletedAt || wanted.has(now.annotationId)) continue;
        ops.push({ type: 'delete', annotationId: now.annotationId, baseVersion: now.version });
      }
    }
    if (ops.length === 0) throw new BadRequestException(NOTHING_TO_RESTORE);

    const { results, batchId } = await this.applyBatch(pdfId, ops, userId, null, true);
    return { batchId, restored: results.filter((result) => result.status === 200).length };
  }
}
