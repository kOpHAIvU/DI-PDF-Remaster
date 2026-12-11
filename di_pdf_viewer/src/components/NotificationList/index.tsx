import { faBell } from '@fortawesome/free-solid-svg-icons';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Icon,
  Skeleton,
  Text,
} from '@vulh/dsys';
import { Fragment, useMemo } from 'react';

import { NotificationItem } from '~/components/NotificationItem';
import { useTranslation } from '~/hooks/useTranslation';
import { groupNotifications } from '~/utils/notifications';

import { GROUP_LABEL, SKELETON_ROWS } from './constants';
import { NotificationListProps } from './types';

/** Rows grouped by day, with the loading, empty and error states (design spec, section 5). */
export function NotificationList({
  list,
  filter,
  onOpen,
  detailed = false,
  renderActions,
  touch = false,
}: NotificationListProps) {
  const { t, i18n } = useTranslation();
  const groups = useMemo(() => groupNotifications(list.items, detailed), [list.items, detailed]);

  if (list.status === 'loading' && !list.items.length) {
    return (
      <div className="flex flex-col gap-1 p-2" aria-busy>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <div key={index} className="flex items-start gap-3 px-2 py-2.5">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-3.5 w-11/12" />
              <Skeleton className="h-3.5 w-2/3" />
              <Skeleton className="h-3 w-16" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (list.status === 'error' && !list.items.length) {
    return (
      <div className="p-3">
        <Alert variant="destructive">
          <AlertTitle>{t('notifications.error.title')}</AlertTitle>
          <AlertDescription className="flex flex-col items-start gap-2">
            {t('notifications.error.description')}
            <Button variant="outline" size="sm" onClick={() => void list.reload()}>
              {t('notifications.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!list.items.length) {
    const neverHadOne = filter === 'all';
    return (
      <Empty className="py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Icon icon={faBell} />
          </EmptyMedia>
          <EmptyTitle>{t(neverHadOne ? 'notifications.empty.title' : 'notifications.caughtUp.title')}</EmptyTitle>
          <EmptyDescription>
            {t(neverHadOne ? 'notifications.empty.description' : 'notifications.caughtUp.description')}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="flex flex-col p-1.5">
      {groups.map((group) => (
        <Fragment key={`${group.key}-${group.items[0].id}`}>
          <Text asChild size="xs" weight="medium" className="px-2.5 pt-2.5 pb-1 text-muted-foreground">
            <h3>
              {group.key === 'date' && group.date
                ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(group.date)
                : t(GROUP_LABEL[group.key as keyof typeof GROUP_LABEL])}
            </h3>
          </Text>
          <ul className="flex flex-col gap-0.5">
            {group.items.map((item) => (
              <li key={item.id}>
                <NotificationItem notification={item} onOpen={onOpen} actions={renderActions?.(item)} touch={touch} />
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
    </div>
  );
}
