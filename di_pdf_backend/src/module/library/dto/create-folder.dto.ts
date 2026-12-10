import { IsMongoId, IsOptional, IsString } from 'class-validator';

export class CreateFolderDto {
  /** Checked by the service (trimmed, 1–100 characters, no "/") so the dialog gets one error code. */
  @IsString()
  name: string;

  /** Omit or `null` for the "My documents" root. */
  @IsOptional()
  @IsMongoId()
  parentId?: string | null;
}
