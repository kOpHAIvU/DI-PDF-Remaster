import type { ReactNode } from 'react';

import type { AppNotification } from '~/services/types';

export interface NotificationItemProps {
  notification: AppNotification;
  /** Opens it: marks it read and goes where it points. */
  onOpen: (notification: AppNotification) => void;
  /** Row menu (the Notifications page). */
  actions?: ReactNode;
  /** Phones: 44px hit targets. */
  touch?: boolean;
}

export interface NotificationPartProps {
  notification: AppNotification;
}
