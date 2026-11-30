import { IsMongoId } from 'class-validator';
import { Types } from 'mongoose';

export class DeleteUserPermissionDto {
  @IsMongoId()
  fileId: Types.ObjectId;

  @IsMongoId()
  userId: Types.ObjectId;
}
