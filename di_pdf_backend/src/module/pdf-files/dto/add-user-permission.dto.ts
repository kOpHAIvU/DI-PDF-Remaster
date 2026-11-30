import { IsIn, IsMongoId } from 'class-validator';
import { Types } from 'mongoose';

import { AccessLevel } from '../schemas/pdf-file.schema';

export class AddUserPermissionDto {
  @IsMongoId()
  fileId: Types.ObjectId;

  @IsMongoId()
  userId: Types.ObjectId;

  /** `Remove` is a command: it takes the user off the file. */
  @IsIn([AccessLevel.EDIT, AccessLevel.VIEW, AccessLevel.REMOVE])
  access: AccessLevel.EDIT | AccessLevel.VIEW | AccessLevel.REMOVE;
}
