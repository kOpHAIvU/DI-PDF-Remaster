import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';

@Schema()
export class RecentDocument {
  // `MongooseSchema.Types.ObjectId`, not `Types.ObjectId`: the latter makes a Mixed path, which stored ids as
  // strings or ObjectIds depending on the caller, so queries silently missed half the entries.
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'PdfFile' })
  fileId: Types.ObjectId;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  userId: Types.ObjectId;

  /** When the user last opened (or uploaded, or was given) the file. The list is sorted by it. */
  @Prop({ type: Date })
  openedAt?: Date;

  /**
   * Legacy `vi-VN` string of the same moment, still written so older clients keep working.
   * @deprecated Read `openedAt`. Remove once `scripts/migrate-recent-opened-at.ts` has run everywhere.
   */
  @Prop()
  date: string;
}
export const RecentDocumentSchema = SchemaFactory.createForClass(RecentDocument);

RecentDocumentSchema.index({ fileId: 1, userId: 1 }, { unique: true });
RecentDocumentSchema.index({ userId: 1, openedAt: -1 });
