import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { IsEnum } from 'class-validator';

@Schema({ timestamps: true })
export class User {
  @Prop()
  gmail: string;

  @Prop()
  fullName: string;

  @Prop()
  password: string;

  @Prop()
  avatar: string;

  @Prop()
  @IsEnum(['GMAIL', 'DEFAULT'], {
    message: 'accountType must be a in the value: GMAIL, DEFAULT',
  })
  accountType: string;

  //   @Prop() //ADMIN, USER
  //   role: string;

  @Prop({ type: String, default: null })
  codeId: string | null; //Validation code send via email

  @Prop({ type: Date, default: null })
  codeExpired: Date | null;

  @Prop({ type: Date, default: null })
  lastEmailSentAt: Date | null; // Last activation email; enforces the resend cooldown

  @Prop({ default: false })
  isActive: boolean;

  @Prop()
  usedStorage: number;

  /** SHA-256 of the current password-reset token; the token itself is only in the email. */
  @Prop({ type: String, default: null })
  resetTokenHash: string | null;

  @Prop({ type: Date, default: null })
  resetTokenExpired: Date | null;

  @Prop({ type: Date, default: null })
  lastResetEmailAt: Date | null; // Enforces the reset-email cooldown

  /** Hashes of the devices and sign-in methods seen, for the "new sign-in" security notification. */
  @Prop({ type: [String], default: [] })
  knownDevices: string[];
}
export const UserSchema = SchemaFactory.createForClass(User);
UserSchema.index({ gmail: 'text', fullName: 'text' });
