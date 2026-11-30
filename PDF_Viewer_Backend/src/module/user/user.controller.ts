import { Controller, Get, Post, Body, Param, Request, Query } from '@nestjs/common';

import { CloudinaryService } from '@/common/cloudinary/cloudinary.service';
import { Public } from '@/common/decorator/customize';
import { PaginationDto } from '@/common/dto/pagination.dto';

import { CreateUserDto } from './dto/create-user.dto';
import { SearchFileDto } from './dto/search-file.dto';
import { UserService } from './user.service';

@Controller('user')
export class UserController {
  constructor(
    private readonly userService: UserService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  @Post()
  @Public()
  create(@Body() createUserDto: CreateUserDto) {
    return this.userService.create(createUserDto);
  }

  @Get('profile')
  async getProfile(@Request() req) {
    return await this.userService.getProfile(req.user._id);
  }

  @Get('user-information/:id')
  async getUserInformation(@Param('id') id: string) {
    return await this.userService.getUserInformation(id);
  }

  @Post('search-user')
  async searchUser(@Body() search: SearchFileDto, @Query() paginationDto: PaginationDto) {
    return await this.userService.searchUser(search, paginationDto);
  }
}
