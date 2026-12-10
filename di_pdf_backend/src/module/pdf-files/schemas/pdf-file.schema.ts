import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Types, Schema as MongooseSchema } from 'mongoose';

export enum AccessLevel {
  VIEW = 'View',
  EDIT = 'Edit',
  GUEST = 'Guest',
  REMOVE = 'Remove',
}

export enum FileType {
  DEFAULT = 'Default',
}

@Schema()
export class SharedUser {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  userId: Types.ObjectId;

  @Prop({ enum: AccessLevel, default: AccessLevel.VIEW })
  access: AccessLevel;
}

@Schema()
export class SharedLink {
  @Prop({ enum: AccessLevel, default: AccessLevel.VIEW })
  access: AccessLevel;

  @Prop({ unique: true, sparse: true })
  token: string;
}

@Schema({ timestamps: true })
export class PdfFile {
  @Prop()
  fileName: string;

  @Prop()
  fileSize: number;

  // A real ObjectId path (`Types.ObjectId` made it Mixed, and uploads stored the owner id as a string).
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User' })
  ownerId: Types.ObjectId;

  @Prop()
  storagePath: string;

  /** S3 key of the first-page preview (`thumbnails/<fileId>.<ext>`), if one was sent. Not counted in `usedStorage`. */
  @Prop({ type: String, default: null })
  thumbnailPath: string | null;

  @Prop()
  type: FileType;

  @Prop({ default: false })
  isPublic: boolean;

  @Prop({ type: [SharedUser], default: [] })
  sharedWith: SharedUser[];

  @Prop({ type: [SharedLink], default: [] })
  sharedLink: SharedLink[];

  /** The owner's folder the file is in; `null` is the "My documents" root. */
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Folder', default: null })
  folderId: Types.ObjectId | null;

  /** Set when the owner moves the file to Trash. Nobody else can open it until it is restored. */
  @Prop({ type: Date, default: null })
  trashedAt: Date | null;

  /** The folder whose trashing took this file along, so restoring that folder brings exactly it back. */
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'Folder', default: null })
  trashedWith: Types.ObjectId | null;

  createdAt?: Date;
  updatedAt?: Date;
}
export const PdfFileSchema = SchemaFactory.createForClass(PdfFile);
PdfFileSchema.index({ ownerId: 1, folderId: 1, trashedAt: 1 });
PdfFileSchema.index({ 'sharedWith.userId': 1, trashedAt: 1 });
PdfFileSchema.index({ trashedAt: 1 });
export const SharedUserSchema = SchemaFactory.createForClass(SharedUser);
export const SharedLinkSchema = SchemaFactory.createForClass(SharedLink);
