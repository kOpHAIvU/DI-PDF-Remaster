import { IsBoolean, IsMongoId } from 'class-validator';
import { Types } from 'mongoose';

export class IsPublicDto {
  @IsMongoId()
  fileId: Types.ObjectId;

  @IsBoolean()
  isPublic: boolean;
}
