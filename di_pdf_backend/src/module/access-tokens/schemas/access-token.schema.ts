import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Schema as MongooseSchema, Types } from 'mongoose';

import { AccessTokenScope } from '../access-tokens.types';

/** A personal access token (docs/design/mcp-server-design.md, section 3). The token itself is never stored. */
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class AccessToken {
  @Prop({ type: MongooseSchema.Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true })
  name: string;

  /** SHA-256 (hex) of the whole token, prefix included. */
  @Prop({ required: true, unique: true })
  tokenHash: string;

  @Prop({ required: true })
  lastFour: string;

  @Prop({ type: String, enum: AccessTokenScope, default: AccessTokenScope.READ })
  scope: AccessTokenScope;

  @Prop({ type: Date, required: true })
  expiresAt: Date;

  @Prop({ type: Date, default: null })
  lastUsedAt: Date | null;

  createdAt: Date;
}
export type AccessTokenDocument = HydratedDocument<AccessToken>;
export const AccessTokenSchema = SchemaFactory.createForClass(AccessToken);
