import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Request } from '@nestjs/common';

import { Public } from '@/common/decorator/customize';
import { AuthenticatedRequest } from '@/common/types/request.types';

import { FileIdParamDto } from './dto/file-id-param.dto';
import { ListNotificationsDto } from './dto/list-notifications.dto';
import { NotificationFilterDto } from './dto/notification-filter.dto';
import { UnsubscribeDto, UnsubscribeQueryDto } from './dto/unsubscribe.dto';
import { UpdateLocaleDto } from './dto/update-locale.dto';
import { UpdateNotificationDto } from './dto/update-notification.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { NotificationPreferencesService } from './notification-preferences.service';
import { NotificationsService } from './notifications.service';

/** The caller's own notifications and settings. Rows and settings of other people are never read or changed. */
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly preferences: NotificationPreferencesService,
  ) {}

  @Get()
  list(@Query() query: ListNotificationsDto, @Request() req: AuthenticatedRequest) {
    return this.notificationsService.list(req.user._id, query);
  }

  @Get('unread-count')
  unreadCount(@Request() req: AuthenticatedRequest) {
    return this.notificationsService.unreadCount(req.user._id);
  }

  @Get('files')
  files(@Request() req: AuthenticatedRequest) {
    return this.notificationsService.files(req.user._id);
  }

  @Post('read-all')
  readAll(@Body() body: NotificationFilterDto, @Request() req: AuthenticatedRequest) {
    return this.notificationsService.readAll(req.user._id, body);
  }

  @Get('preferences')
  getPreferences(@Request() req: AuthenticatedRequest) {
    return this.preferences.view(req.user._id);
  }

  @Put('preferences')
  updatePreferences(@Body() body: UpdatePreferencesDto, @Request() req: AuthenticatedRequest) {
    return this.preferences.update(req.user._id, body);
  }

  @Put('locale')
  setLocale(@Body() body: UpdateLocaleDto, @Request() req: AuthenticatedRequest) {
    return this.preferences.setLocale(req.user._id, body);
  }

  @Post('files/:id/mute')
  mute(@Param() { id }: FileIdParamDto, @Request() req: AuthenticatedRequest) {
    return this.preferences.setMuted(req.user._id, id, true);
  }

  @Delete('files/:id/mute')
  unmute(@Param() { id }: FileIdParamDto, @Request() req: AuthenticatedRequest) {
    return this.preferences.setMuted(req.user._id, id, false);
  }

  /** From an email, without signing in: the signed token says who and what. */
  @Post('unsubscribe')
  @Public()
  @HttpCode(200)
  unsubscribe(@Body() body: UnsubscribeDto, @Query() query: UnsubscribeQueryDto) {
    return this.preferences.unsubscribe(body.token ?? query.token);
  }

  @Patch(':id')
  setRead(@Param('id') id: string, @Body() body: UpdateNotificationDto, @Request() req: AuthenticatedRequest) {
    return this.notificationsService.setRead(req.user._id, id, body.read);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Request() req: AuthenticatedRequest) {
    return this.notificationsService.remove(req.user._id, id);
  }
}
