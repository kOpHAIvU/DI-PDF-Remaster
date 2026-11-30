import { IsIn, IsMongoId } from 'class-validator';
import { Types } from 'mongoose';

import { AccessLevel } from '../schemas/pdf-file.schema';

export class AddLinkPermissionDto {
  @IsMongoId()
  fileId: Types.ObjectId;

  @IsIn([AccessLevel.EDIT, AccessLevel.VIEW])
  access: AccessLevel.EDIT | AccessLevel.VIEW;
}
