import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';

/** A file one person starred. Per person: starring a shared file changes nothing for anyone else. */
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Star {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'PdfFile', required: true })
  fileId: Types.ObjectId;

  createdAt?: Date;
}
export const StarSchema = SchemaFactory.createForClass(Star);
StarSchema.index({ userId: 1, fileId: 1 }, { unique: true });
StarSchema.index({ userId: 1, createdAt: -1 });
StarSchema.index({ fileId: 1 });
