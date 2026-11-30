import { IsNotEmpty } from 'class-validator';

export class SearchFileDto {
  @IsNotEmpty()
  fileId: string;

  @IsNotEmpty()
  searchInput: string;
}
