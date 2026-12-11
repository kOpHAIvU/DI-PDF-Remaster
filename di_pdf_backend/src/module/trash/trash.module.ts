import { Module } from '@nestjs/common';

import { TrashController } from './trash.controller';
import { TrashService } from './trash.service';
import { LibraryModule } from '../library/library.module';
import { PdfFilesModule } from '../pdf-files/pdf-files.module';
import { SearchQueueModule } from '../search/search-queue.module';

@Module({
  imports: [PdfFilesModule, LibraryModule, SearchQueueModule],
  controllers: [TrashController],
  providers: [TrashService],
})
export class TrashModule {}
