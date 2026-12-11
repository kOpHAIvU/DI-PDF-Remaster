import { IsMongoId } from 'class-validator';

export class FileIdParamDto {
  @IsMongoId()
  id: string;
}
