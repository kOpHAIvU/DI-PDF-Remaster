import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';

/** Someone other than the owner opened a file, at least once: the owner is told the first time only (R15). */
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class FileOpen {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'PdfFile', required: true })
  fileId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  userId: Types.ObjectId;
}
export const FileOpenSchema = SchemaFactory.createForClass(FileOpen);
FileOpenSchema.index({ fileId: 1, userId: 1 }, { unique: true });
