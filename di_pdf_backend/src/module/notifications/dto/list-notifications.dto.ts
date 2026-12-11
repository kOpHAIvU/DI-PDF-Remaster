import { IsMongoId, IsOptional } from 'class-validator';

import { NotificationFilterDto } from './notification-filter.dto';

export class ListNotificationsDto extends NotificationFilterDto {
  /** `nextCursor` of the previous page. */
  @IsOptional()
  @IsMongoId()
  cursor?: string;
}
