'use client';

import { faCheckDouble, faGear } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Heading,
  Icon,
  Label,
  NativeSelect,
  NativeSelectOption,
  Tabs,
  TabsList,
  TabsTrigger,
  Text,
  toast,
} from '@vulh/dsys';
import Link from 'next/link';
import { useCallback, useEffect, useId, useState } from 'react';

import { NotificationList } from '~/components/NotificationList';
import { NOTIFICATION_TAB_LABEL, PAGE_TABS } from '~/constants/notifications';
import { ROUTES } from '~/constants/routes';
import { useNotifications } from '~/contexts/NotificationsContext';
import { useNotificationList } from '~/hooks/useNotificationList';
import { useSearchParamsState } from '~/hooks/useSearchParamsState';
import { useTranslation } from '~/hooks/useTranslation';
import { notificationService } from '~/services/notificationService';
import type { NotificationFileOption, NotificationFilter } from '~/services/types';

import { FILE_PARAM, TAB_PARAM } from './constants';
import { NotificationRowMenu } from './NotificationRowMenu';

/**
 * Notifications (`/notifications`, design spec section 6): every notification from the last 90 days, by tab and by
 * file, grouped by day, 20 at a time. The tab and file are kept in the URL.
 */
export function NotificationsView() {
  const { t } = useTranslation();
  const fileSelectId = useId();
  const { unreadCount, open } = useNotifications();
  const [params, setParams] = useSearchParamsState();
  const tabParam = params.get(TAB_PARAM) as NotificationFilter | null;
  const filter: NotificationFilter = tabParam && PAGE_TABS.includes(tabParam) ? tabParam : 'all';
  const fileId = params.get(FILE_PARAM) ?? undefined;
  const list = useNotificationList(filter, fileId);
  const [files, setFiles] = useState<NotificationFileOption[]>([]);
  const [mutedFiles, setMutedFiles] = useState<Set<string>>(new Set());

  useEffect(() => {
    notificationService
      .files()
      .then(setFiles)
      .catch(() => setFiles([]));
    notificationService
      .preferences()
      .then((preferences) => setMutedFiles(new Set(preferences.mutedFiles)))
      .catch(() => undefined);
  }, []);

  const setMuted = useCallback(
    async (mutedFileId: string, muted: boolean) => {
      const apply = (on: boolean) =>
        setMutedFiles((current) => {
          const next = new Set(current);
          if (on) next.add(mutedFileId);
          else next.delete(mutedFileId);
          return next;
        });
      apply(muted);
      try {
        await notificationService.setMuted(mutedFileId, muted);
        toast.success(t(muted ? 'notifications.menu.muted' : 'notifications.menu.unmuted'));
      } catch {
        apply(!muted);
        toast.error(t('notifications.menu.muteFailed'));
      }
    },
    [t],
  );

  return (
    <div className="m-3 max-w-3xl sm:m-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3 sm:mb-6">
        <div className="min-w-0">
          <Heading level={1} size="xl">
            {t('notifications.title')}
          </Heading>
          <Text variant="muted" className="mt-1">
            {t('notifications.page.description')}
          </Text>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" disabled={unreadCount === 0} onClick={() => void list.markAllRead()}>
            <Icon icon={faCheckDouble} />
            {t('notifications.markAllRead')}
          </Button>
          <Button asChild variant="ghost" size="icon-sm" aria-label={t('notificationSettings.title')}>
            <Link href={ROUTES.NOTIFICATION_SETTINGS}>
              <Icon icon={faGear} />
            </Link>
          </Button>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={filter} onValueChange={(value) => setParams({ [TAB_PARAM]: value === 'all' ? undefined : value })}>
          <TabsList>
            {PAGE_TABS.map((tab) => (
              <TabsTrigger key={tab} value={tab}>
                {t(NOTIFICATION_TAB_LABEL[tab])}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {files.length > 0 && (
          <div className="flex items-center gap-2">
            <Label htmlFor={fileSelectId}>{t('notifications.page.file')}</Label>
            <NativeSelect
              id={fileSelectId}
              value={fileId ?? ''}
              onChange={(event) => setParams({ [FILE_PARAM]: event.target.value })}
              className="max-w-[240px]"
            >
              <NativeSelectOption value="">{t('notifications.page.allFiles')}</NativeSelectOption>
              {files.map((file) => (
                <NativeSelectOption key={file.id} value={file.id}>
                  {file.name || t('notifications.untitledFile')}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </div>
        )}
      </div>

      <div className="rounded-lg border bg-card">
        <NotificationList
          list={list}
          filter={filter}
          onOpen={open}
          detailed
          renderActions={(notification) => (
            <NotificationRowMenu
              notification={notification}
              muted={!!notification.file && mutedFiles.has(notification.file.id)}
              onSetRead={(item, read) => void list.setRead(item, read)}
              onSetMuted={(rowFileId, muted) => void setMuted(rowFileId, muted)}
              onRemove={(item) => void list.remove(item)}
            />
          )}
        />
      </div>

      {list.items.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <Text size="sm" variant="muted" aria-live="polite">
            {t('notifications.page.showing', {
              shown: list.items.length,
              total: Math.max(list.total, list.items.length),
            })}
          </Text>
          {list.hasMore && (
            <Button variant="outline" size="sm" disabled={list.loadingMore} onClick={() => void list.loadMore()}>
              {t('notifications.page.loadMore')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
