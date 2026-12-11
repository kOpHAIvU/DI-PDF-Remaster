import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema } from 'mongoose';

/**
 * One annotation of one file (docs/design/pdf-engine-decision.md, section 4). `data` is the viewer engine's record,
 * opaque to the API. A delete keeps the row with `deletedAt` set, so a stale editor gets a conflict, not a revival.
 */
@Schema({ timestamps: true })
export class Annotation {
  @Prop({ required: true, index: true })
  pdfId: string;

  /** The PDF annotation's name (`/NM`), chosen by the client and stable across saves. */
  @Prop({ required: true })
  annotationId: string;

  /** 1-based page number. */
  @Prop({ required: true })
  page: number;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  data: unknown;

  /** Role → SHA-256 of bytes stored with `POST /annotations/:pdfId/resources`. */
  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  resources: Record<string, string>;

  /** The hashes in `resources`, as an indexed list, for checking that a resource belongs to the file. */
  @Prop({ type: [String], default: [] })
  resourceHashes: string[];

  @Prop({ required: true, default: 0 })
  version: number;

  /**
   * Drawing order on its page, higher in front (known issue 13). The client sends it; rows saved before it existed
   * read as their creation time (`toStored`), which keeps their old stacking.
   */
  @Prop({ type: Number })
  order?: number;

  @Prop({ type: String, default: null })
  updatedBy: string | null;

  @Prop({ type: Date, default: null })
  deletedAt: Date | null;
}
export const AnnotationSchema = SchemaFactory.createForClass(Annotation);
AnnotationSchema.index({ pdfId: 1, annotationId: 1 }, { unique: true });
AnnotationSchema.index({ pdfId: 1, resourceHashes: 1 });
