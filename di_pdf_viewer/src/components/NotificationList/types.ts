import type { ReactNode } from 'react';

import type { NotificationListState } from '~/hooks/types';
import type { AppNotification, NotificationFilter } from '~/services/types';

export interface NotificationListProps {
  list: NotificationListState;
  filter: NotificationFilter;
  onOpen: (notification: AppNotification) => void;
  /** The page: Today, Yesterday, Earlier this week, then by date. Otherwise Today and Earlier. */
  detailed?: boolean;
  /** Row menu, on the page. */
  renderActions?: (notification: AppNotification) => ReactNode;
  touch?: boolean;
}
