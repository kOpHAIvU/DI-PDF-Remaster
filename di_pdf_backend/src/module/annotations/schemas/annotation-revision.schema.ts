import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema } from 'mongoose';

import { REVISION_TYPES, RevisionType } from '../annotation-history.types';
import { HISTORY_RETENTION_SECONDS } from '../annotations.constants';

/**
 * One applied op on one annotation (plan 7.3): the row as it was right after it, so any earlier state of a file's
 * annotations can be rebuilt. Append-only; written in the same request as the save, never for a 409. A `base`
 * revision is the row as it was before its first recorded change (it predates the history), and is not an entry.
 */
@Schema({ collection: 'annotation_revisions', versionKey: false })
export class AnnotationRevision {
  @Prop({ required: true })
  pdfId: string;

  @Prop({ required: true })
  annotationId: string;

  /** The row's version after this op. */
  @Prop({ required: true })
  version: number;

  @Prop({ required: true, enum: REVISION_TYPES })
  type: RevisionType;

  @Prop({ required: true })
  page: number;

  /** The engine record after the op; null for a delete. */
  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  data: unknown;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  resources: Record<string, string>;

  @Prop({ type: [String], default: [] })
  resourceHashes: string[];

  @Prop({ type: Number, default: 0 })
  order: number;

  /** The engine subtype ("highlight", "ink"…), kept for deletes too, so the timeline can name what was removed. */
  @Prop({ type: String, default: null })
  subtype: string | null;

  @Prop({ type: String, default: null })
  userId: string | null;

  /** Copied when written, so a later rename doesn't rewrite history. Null for a share-link guest. */
  @Prop({ type: String, default: null })
  userName: string | null;

  /** One id per `PUT /batch` (or restore): every op of one save shares it. */
  @Prop({ required: true })
  batchId: string;

  @Prop({ type: Date, default: () => new Date() })
  createdAt: Date;
}

export const AnnotationRevisionSchema = SchemaFactory.createForClass(AnnotationRevision);
AnnotationRevisionSchema.index({ pdfId: 1, createdAt: -1, _id: -1 });
AnnotationRevisionSchema.index({ pdfId: 1, annotationId: 1, createdAt: -1 });
AnnotationRevisionSchema.index({ pdfId: 1, resourceHashes: 1 });
AnnotationRevisionSchema.index({ createdAt: 1 }, { expireAfterSeconds: HISTORY_RETENTION_SECONDS });
