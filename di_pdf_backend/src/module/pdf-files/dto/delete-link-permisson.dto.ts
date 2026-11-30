import { IsMongoId, IsNotEmpty } from 'class-validator';
import { Types } from 'mongoose';

export class DeleteLinkPermissionDto {
  @IsMongoId()
  fileId: Types.ObjectId;

  @IsNotEmpty()
  token: string;
}
