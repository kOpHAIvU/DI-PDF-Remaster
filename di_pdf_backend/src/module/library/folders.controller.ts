import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Request } from '@nestjs/common';

import { AuthenticatedRequest } from '@/common/types/request.types';
import { AllowAccessToken } from '@/module/access-tokens/access-token.decorator';
import { AccessTokenScope } from '@/module/access-tokens/access-tokens.types';

import { CreateFolderDto } from './dto/create-folder.dto';
import { ListFilesDto } from './dto/list-files.dto';
import { UpdateFolderDto } from './dto/update-folder.dto';
import { FoldersService } from './folders.service';

/** Folders of "My documents". Every route is the folder owner's (checked by `FoldersService`). */
@Controller('folders')
export class FoldersController {
  constructor(private readonly foldersService: FoldersService) {}

  @Post()
  create(@Request() req: AuthenticatedRequest, @Body() body: CreateFolderDto) {
    return this.foldersService.create(req.user._id, body);
  }

  @Get('tree')
  tree(@Request() req: AuthenticatedRequest) {
    return this.foldersService.tree(req.user._id);
  }

  /** `root` for the top of "My documents". */
  @Get(':id/contents')
  @AllowAccessToken(AccessTokenScope.READ)
  contents(@Param('id') id: string, @Query() query: ListFilesDto, @Request() req: AuthenticatedRequest) {
    return this.foldersService.contents(id, req.user._id, query);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: UpdateFolderDto, @Request() req: AuthenticatedRequest) {
    return this.foldersService.update(id, req.user._id, body);
  }

  /** Moves the folder and everything in it to Trash. */
  @Delete(':id')
  trash(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.foldersService.trash(id, req.user._id);
  }
}
