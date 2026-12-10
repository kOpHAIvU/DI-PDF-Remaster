import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { AwsModule } from '@/aws/aws.module';
import { GateWayModule } from '@/common/gateway/gateway.module';

import { DocumentItemsService } from './document-items.service';
import { FoldersController } from './folders.controller';
import { FoldersService } from './folders.service';
import { LibraryCountsService } from './library-counts.service';
import { LibraryController } from './library.controller';
import { Folder, FolderSchema } from './schemas/folder.schema';
import { Star, StarSchema } from './schemas/star.schema';
import { StarsService } from './stars.service';
import { PdfFile, PdfFileSchema } from '../pdf-files/schemas/pdf-file.schema';
import { RecentDocument, RecentDocumentSchema } from '../recent-document/schemas/recent-document.schema';
import { SearchQueueModule } from '../search/search-queue.module';
import { User, UserSchema } from '../user/schemas/user.schema';

/**
 * Folders, stars and the rows every Dashboard list shows. Registers the models it reads itself, so it depends on no
 * other feature module and pdf-files, recent-document, trash and search can all import it.
 */
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Folder.name, schema: FolderSchema },
      { name: Star.name, schema: StarSchema },
      { name: PdfFile.name, schema: PdfFileSchema },
      { name: User.name, schema: UserSchema },
      { name: RecentDocument.name, schema: RecentDocumentSchema },
    ]),
    AwsModule,
    GateWayModule,
    SearchQueueModule,
  ],
  controllers: [FoldersController, LibraryController],
  providers: [DocumentItemsService, FoldersService, StarsService, LibraryCountsService],
  exports: [DocumentItemsService, FoldersService, StarsService, MongooseModule],
})
export class LibraryModule {}
