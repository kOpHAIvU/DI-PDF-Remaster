import { Controller, Get, Post, Body, Param, Request, Query } from '@nestjs/common';

import { Public } from '@/common/decorator/customize';
import { PaginationDto } from '@/common/dto/pagination.dto';
import { AuthenticatedRequest } from '@/common/types/request.types';
import { AllowAccessToken } from '@/module/access-tokens/access-token.decorator';
import { AccessTokenScope } from '@/module/access-tokens/access-tokens.types';

import { CurrentFile, RequireFileRole } from '../pdf-files/file-access.decorator';
import { FileContext, FileRole } from '../pdf-files/file-access.types';
import { CreateUserDto } from './dto/create-user.dto';
import { SearchFileDto } from './dto/search-file.dto';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Post()
  @Public()
  create(@Body() createUserDto: CreateUserDto) {
    return this.userService.create(createUserDto);
  }

  @Get('profile')
  @AllowAccessToken(AccessTokenScope.READ)
  async getProfile(@Request() req: AuthenticatedRequest) {
    return await this.userService.getProfile(req.user._id);
  }

  @Get('storage')
  @AllowAccessToken(AccessTokenScope.READ)
  async getStorageUsage(@Request() req: AuthenticatedRequest) {
    return await this.userService.getStorageUsage(req.user._id);
  }

  @Get('user-information/:id')
  async getUserInformation(@Param('id') id: string) {
    return await this.userService.getUserInformation(id);
  }

  @Post('search-user')
  @RequireFileRole(FileRole.OWNER, { from: { in: 'body', key: 'fileId' } })
  async searchUser(
    @CurrentFile() { file }: FileContext,
    @Body() search: SearchFileDto,
    @Query() paginationDto: PaginationDto,
  ) {
    return await this.userService.searchUser(file, search, paginationDto);
  }
}
