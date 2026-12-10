import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Schema as MongooseSchema, Types } from 'mongoose';

import { FOLDER_COLORS } from '../library.constants';

import type { FolderColor } from '../library.types';

/**
 * One folder of "My documents". Folders belong to one owner and only hold that owner's files
 * (docs/find-and-organize-documents.md, section 2).
 */
@Schema({ timestamps: true })
export class Folder {
  /** 1–100 characters, trimmed, no "/". */
  @Prop({ required: true })
  name: string;

  /** `name` lower-cased, for the case-insensitive "unique among siblings" rule. */
  @Prop({ required: true })
  nameKey: string;

  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true })
  ownerId: Types.ObjectId;

  /** The icon's colour, picked from the folder's menu. */
  @Prop({ type: String, enum: FOLDER_COLORS, default: 'default' })
  color: FolderColor;

  /** `null` is the "My documents" root. */
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Folder', default: null })
  parentId: Types.ObjectId | null;

  /** Root → parent, for breadcrumbs and "everything inside". */
  @Prop({ type: [MongooseSchema.Types.ObjectId], default: [] })
  ancestors: Types.ObjectId[];

  @Prop({ type: Date, default: null })
  trashedAt: Date | null;

  /** The folder whose trashing took this one along (itself for the folder that was trashed). */
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Folder', default: null })
  trashedWith: Types.ObjectId | null;

  createdAt?: Date;
  updatedAt?: Date;
}
export const FolderSchema = SchemaFactory.createForClass(Folder);
FolderSchema.index(
  { ownerId: 1, parentId: 1, nameKey: 1 },
  { unique: true, partialFilterExpression: { trashedAt: { $type: 'null' } } },
);
FolderSchema.index({ ancestors: 1 });
FolderSchema.index({ ownerId: 1, trashedAt: 1 });
