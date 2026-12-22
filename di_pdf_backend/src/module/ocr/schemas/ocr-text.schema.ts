import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';

import { OcrFailReason, OcrRowStatus } from '../ocr.types';

export const OCR_ROW_STATUSES: OcrRowStatus[] = ['pending', 'done', 'not_needed', 'no_text', 'failed'];

@Schema({ _id: false })
export class OcrPageText {
  @Prop({ required: true })
  page: number;

  @Prop({ required: true })
  text: string;
}
export const OcrPageTextSchema = SchemaFactory.createForClass(OcrPageText);

/**
 * The text the OCR worker recognised in one file, kept here so a search re-index doesn't lose it
 * (docs/design/ocr-worker-design.md, section 3). Never logged.
 */
@Schema({ collection: 'ocr_texts', timestamps: true })
export class OcrText {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'PdfFile', required: true, unique: true })
  fileId: Types.ObjectId;

  /** The current job: a result for any other is ignored (rule O4). */
  @Prop({ required: true })
  jobId: string;

  @Prop({ required: true })
  attempt: number;

  @Prop({ required: true })
  requestedAt: Date;

  @Prop({ type: String, enum: OCR_ROW_STATUSES, required: true })
  status: OcrRowStatus;

  @Prop({ type: String, default: null })
  reason: OcrFailReason | null;

  @Prop({ type: [OcrPageTextSchema], default: [] })
  pages: OcrPageText[];

  createdAt?: Date;
  updatedAt?: Date;
}
export const OcrTextSchema = SchemaFactory.createForClass(OcrText);
OcrTextSchema.index({ status: 1, requestedAt: 1 });
