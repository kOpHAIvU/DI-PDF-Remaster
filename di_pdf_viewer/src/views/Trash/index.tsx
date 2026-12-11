'use client';

import {
  faCircleInfo,
  faEllipsisVertical,
  faFileLines,
  faFolder,
  faRotateLeft,
  faTrashCan,
  faXmark,
} from '@fortawesome/free-solid-svg-icons';
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  Checkbox,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Heading,
  Icon,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
  toast,
} from '@vulh/dsys';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { TRASH_RETENTION_DAYS, TRASH_SOON_DAYS } from '~/constants/organize';
import { ROUTES } from '~/constants/routes';
import { useLibrary } from '~/contexts/LibraryContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import { trashService } from '~/services/trashService';
import { TrashItem } from '~/services/types';
import { formatRelative } from '~/utils/date';
import { formatBytes } from '~/utils/file';

import { DAY_MS } from './constants';
import { PendingDelete } from './types';

const keyOf = (item: TrashItem) => `${item.kind}:${item.id}`;
const toSelection = (items: TrashItem[]) => ({
  fileIds: items.filter((item) => item.kind === 'file').map((item) => item.id),
  folderIds: items.filter((item) => item.kind === 'folder').map((item) => item.id),
});

/**
 * Trash (`/trash`, design spec 6.4): what you moved here in the last 30 days. Restore brings items back where they
 * were (or to My documents when their folder is gone); Delete forever and Empty trash ask first, because they can't be
 * undone.
 */
export function TrashView() {
  const { t, i18n } = useTranslation();
  const { md: isWide } = useBreakpoint();
  const { navigate } = useAppNavigate();
  const library = useLibrary();
  const { notifyChanged, version } = library;
  const [items, setItems] = useState<TrashItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [pending, setPending] = useState<PendingDelete>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const { setCurrentFolderId } = library;
  useEffect(() => {
    setCurrentFolderId(null);
  }, [setCurrentFolderId]);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    trashService
      .list()
      .then((list) => !cancelled && setItems(list))
      .catch((error: unknown) => {
        console.error('Trash error:', error);
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey, version]);

  const reload = useCallback(() => {
    setSelected(new Set());
    setReloadKey((value) => value + 1);
  }, []);

  const selectedItems = useMemo(() => (items ?? []).filter((item) => selected.has(keyOf(item))), [items, selected]);
  const allSelected = !!items && items.length > 0 && selectedItems.length === items.length;
  const someSelected = selectedItems.length > 0 ? 'indeterminate' : false;
  const allState = allSelected || someSelected;

  const toggle = (item: TrashItem) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(keyOf(item))) next.delete(keyOf(item));
      else next.add(keyOf(item));
      return next;
    });

  const restore = async (list: TrashItem[]) => {
    setIsBusy(true);
    try {
      const restored = await trashService.restore(toSelection(list));
      notifyChanged();
      reload();
      if (restored.length === 1) {
        const [item] = restored;
        const open = {
          label: t('trash.openFolder'),
          onClick: () => navigate(item.folderId ? ROUTES.FOLDER(item.folderId) : ROUTES.FILES),
        };
        if (item.toRoot) toast.success(t('trash.restoredToRoot', { name: item.name }), { action: open });
        else toast.success(t('trash.restored', { name: item.name }), { action: open });
      } else {
        toast.success(t('trash.restoredMany', { count: restored.length }));
        if (restored.some((item) => item.toRoot)) toast.info(t('trash.someToRoot'));
      }
    } catch (error) {
      console.error('Restore failed:', error);
      toast.error(t('trash.restoreFailed'));
    } finally {
      setIsBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!pending) return;
    setIsBusy(true);
    try {
      if (pending.kind === 'empty') await trashService.empty();
      else await trashService.deleteForever(toSelection(pending.items));
      toast.success(t(pending.kind === 'empty' ? 'trash.emptied' : 'trash.deleted'));
      setPending(null);
      notifyChanged();
      reload();
    } catch (error) {
      console.error('Delete forever failed:', error);
      toast.error(t('trash.deleteFailed'));
    } finally {
      setIsBusy(false);
    }
  };

  const daysLeft = (item: TrashItem) =>
    Math.max(0, Math.ceil((new Date(item.purgeAt).getTime() - Date.now()) / DAY_MS));

  return (
    <div className="m-3 sm:m-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Heading level={1} size="xl">
          {t('nav.trash')}
        </Heading>
        <Button
          variant="destructive-outline"
          disabled={!items || items.length === 0}
          onClick={() => setPending({ kind: 'empty' })}
        >
          <Icon icon={faTrashCan} />
          {t('trash.empty.action')}
        </Button>
      </div>

      <Alert className="mb-4">
        <Icon icon={faCircleInfo} />
        <AlertDescription>{t('trash.notice', { days: TRASH_RETENTION_DAYS })}</AlertDescription>
      </Alert>

      {failed && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription className="flex items-center justify-between gap-3">
            {t('trash.error')}
            <Button size="sm" variant="outline" onClick={reload}>
              {t('common.tryAgain')}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {selectedItems.length > 0 && (
        <div
          role="toolbar"
          aria-label={t('dashboard.selection.toolbar')}
          className="mb-3 flex min-h-9 flex-wrap items-center gap-2 rounded-lg border bg-card px-2 py-1 shadow-xs"
        >
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t('dashboard.selection.clear')}
            onClick={() => setSelected(new Set())}
          >
            <Icon icon={faXmark} />
          </Button>
          <Text size="sm" weight="medium" aria-live="polite" className="mr-auto">
            {t('dashboard.selection.count', { count: selectedItems.length })}
          </Text>
          <Button size="sm" disabled={isBusy} onClick={() => void restore(selectedItems)}>
            <Icon icon={faRotateLeft} />
            {t('trash.restore')}
          </Button>
          <Button
            size="sm"
            variant="destructive-outline"
            disabled={isBusy}
            onClick={() => setPending({ kind: 'items', items: selectedItems })}
          >
            <Icon icon={faTrashCan} />
            {t('trash.deleteForever.action')}
          </Button>
        </div>
      )}

      {items && items.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Icon icon={faTrashCan} />
            </EmptyMedia>
            <EmptyTitle>{t('trash.emptyState')}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10 pr-0 pl-4">
                  <Checkbox
                    checked={allState}
                    onCheckedChange={() =>
                      setSelected(allState === true ? new Set() : new Set((items ?? []).map(keyOf)))
                    }
                    aria-label={t('dashboard.selection.selectAll')}
                  />
                </TableHead>
                <TableHead>{t('dashboard.fileName')}</TableHead>
                {isWide && <TableHead>{t('trash.wasIn')}</TableHead>}
                {isWide && <TableHead className="w-36">{t('trash.deletedAt')}</TableHead>}
                <TableHead className="w-32">{t('trash.deletedIn')}</TableHead>
                {isWide && <TableHead className="w-24 text-right">{t('dashboard.fileSize')}</TableHead>}
                <TableHead className="w-12">
                  <span className="sr-only">{t('dashboard.actions.column')}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!items &&
                !failed &&
                Array.from({ length: 4 }, (_, index) => (
                  <TableRow key={index} aria-hidden>
                    <TableCell colSpan={isWide ? 7 : 4}>
                      <Skeleton className="h-5 w-3/5" />
                    </TableCell>
                  </TableRow>
                ))}
              {(items ?? []).map((item) => {
                const days = daysLeft(item);
                return (
                  <TableRow
                    key={keyOf(item)}
                    data-state={selected.has(keyOf(item)) ? 'selected' : undefined}
                    className="h-14"
                  >
                    <TableCell className="pr-0 pl-4">
                      <Checkbox
                        checked={selected.has(keyOf(item))}
                        onCheckedChange={() => toggle(item)}
                        aria-label={t('dashboard.selection.select', { name: item.name })}
                      />
                    </TableCell>
                    <TableCell className="max-w-0">
                      <div className="flex min-w-0 items-center gap-3">
                        <Icon
                          icon={item.kind === 'folder' ? faFolder : faFileLines}
                          className={item.kind === 'folder' ? 'text-primary' : 'text-muted-foreground'}
                        />
                        <Text size="sm" weight="medium" className="truncate" title={item.name}>
                          {item.name}
                          {item.kind === 'folder' && (
                            <span className="font-normal text-muted-foreground">
                              {' '}
                              {t('trash.folderWith', { count: item.fileCount })}
                            </span>
                          )}
                        </Text>
                      </div>
                    </TableCell>
                    {isWide && (
                      <TableCell className="max-w-48 truncate">
                        <Text size="sm" variant="muted">
                          {[t('nav.myFiles'), ...item.location.map((folder) => folder.name)].join(' / ')}
                        </Text>
                      </TableCell>
                    )}
                    {isWide && (
                      <TableCell>
                        <Text size="sm">{formatRelative(item.trashedAt, i18n.language)}</Text>
                      </TableCell>
                    )}
                    <TableCell>
                      <Text size="sm" className={cn(days <= TRASH_SOON_DAYS && 'text-destructive')}>
                        {t('trash.daysLeft', { count: days })}
                      </Text>
                    </TableCell>
                    {isWide && (
                      <TableCell className="text-right">
                        <Text size="sm" variant="muted">
                          {formatBytes(item.size, i18n.language)}
                        </Text>
                      </TableCell>
                    )}
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t('dashboard.actions.menu', { name: item.name })}
                          >
                            <Icon icon={faEllipsisVertical} />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-[180px]">
                          <DropdownMenuItem onSelect={() => void restore([item])}>
                            <Icon icon={faRotateLeft} />
                            {t('trash.restore')}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => setPending({ kind: 'items', items: [item] })}
                          >
                            <Icon icon={faTrashCan} />
                            {t('trash.deleteForever.action')}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}

      <AlertDialog open={!!pending} onOpenChange={(open) => !open && !isBusy && setPending(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pending?.kind === 'empty'
                ? t('trash.empty.title')
                : t('trash.deleteForever.title', { count: pending?.kind === 'items' ? pending.items.length : 0 })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t('trash.deleteForever.description')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isBusy}>{t('common.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isBusy}
              onClick={(event) => {
                event.preventDefault();
                void confirmDelete();
              }}
            >
              {pending?.kind === 'empty' ? t('trash.empty.action') : t('trash.deleteForever.action')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
