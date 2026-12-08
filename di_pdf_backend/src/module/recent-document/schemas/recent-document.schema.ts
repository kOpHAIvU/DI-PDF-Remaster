import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types } from 'mongoose';

@Schema()
export class RecentDocument {
  @Prop()
  fileId: Types.ObjectId;

  @Prop()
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
