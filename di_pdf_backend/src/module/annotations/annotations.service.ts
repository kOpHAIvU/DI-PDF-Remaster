import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { createHash } from 'crypto';
import { Model } from 'mongoose';

import { AwsService } from '@/aws/aws.service';
import { PdfCollabGateway } from '@/common/gateway/gateway.module';

import {
  DUPLICATE_KEY,
  INVALID_OP,
  NO_RESOURCE_UPLOADED,
  RESOURCE_NOT_FOUND,
  RESOURCE_PREFIX,
  SHA256_PATTERN,
} from './annotations.constants';
import { toStored } from './annotations.mapper';
import { BatchResult, SavedOp, StoredAnnotation } from './annotations.types';
import { PdfFileDocument } from '../pdf-files/file-access.types';
import { AnnotationOpDto, BatchAnnotationsDto } from './dto/batch-annotations.dto';
import { Annotation } from './schemas/annotation.schema';
import { SearchIndexQueue } from '../search/search-queue.service';

@Injectable()
export class AnnotationsService {
  constructor(
    @InjectModel(Annotation.name)
    private readonly annotationModel: Model<Annotation>,
    private readonly awsService: AwsService,
    private readonly gateway: PdfCollabGateway,
    private readonly searchQueue: SearchIndexQueue,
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
    const pdfId = file._id.toString();
    const results: BatchResult[] = [];
    const saved: SavedOp[] = [];

    for (const op of dto.ops) {
      const result = await this.applyOp(pdfId, op, userId);
      results.push(result.result);
      if (result.saved) saved.push(result.saved);
    }

    if (saved.length > 0) {
      this.gateway.emitAnnotationsChanged({ pdfId, ops: saved, by: socketId });
      // Notes are searchable: re-index them, debounced.
      void this.searchQueue.notesChanged(pdfId);
    }
    return { results };
  }

  private async applyOp(
    pdfId: string,
    op: AnnotationOpDto,
    userId: string | null,
  ): Promise<{ result: BatchResult; saved?: SavedOp }> {
    const annotationId = op.type === 'upsert' ? op.annotation?.id : op.annotationId;
    if (!annotationId) throw new BadRequestException(INVALID_OP);
    const filter = { pdfId, annotationId, version: op.baseVersion };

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
          return {
            result: { annotationId, status: 200, version: row.version },
            saved: { type: 'delete', id: annotationId, version: row.version },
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

  /** Any access (checked by `FileAccessGuard`). A resource's bytes, only when one of the file's rows names it. */
  async readResource(file: PdfFileDocument, hash: string) {
    if (!SHA256_PATTERN.test(hash)) throw new NotFoundException(RESOURCE_NOT_FOUND);
    const used = await this.annotationModel.exists({ pdfId: file._id.toString(), resourceHashes: hash });
    if (!used) throw new NotFoundException(RESOURCE_NOT_FOUND);
    return await this.awsService.getFile(`${RESOURCE_PREFIX}${hash}`);
  }
}
