import { IsIn, IsMongoId, IsOptional } from 'class-validator';

import { NOTIFICATION_FILTERS } from '../notifications.constants';
import { NotificationFilter } from '../notifications.types';

export class NotificationFilterDto {
  @IsOptional()
  @IsIn(NOTIFICATION_FILTERS)
  filter?: NotificationFilter;

  @IsOptional()
  @IsMongoId()
  fileId?: string;
}
