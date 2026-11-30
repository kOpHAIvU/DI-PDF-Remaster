import { IsNotEmpty } from 'class-validator';

export class CreateRecentDocumentDto {
  @IsNotEmpty()
  fileId: string;
}
