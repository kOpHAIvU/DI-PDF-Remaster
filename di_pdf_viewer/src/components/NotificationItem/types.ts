import type { ReactNode } from 'react';

import type { AppNotification } from '~/services/types';

export interface NotificationItemProps {
  notification: AppNotification;
  onOpen: (notification: AppNotification) => void;
  actions?: ReactNode;
  /** Phones: 44px hit targets. */
  touch?: boolean;
}

export interface NotificationPartProps {
  notification: AppNotification;
}
