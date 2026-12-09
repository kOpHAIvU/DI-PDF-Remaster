import {
  Button,
  cn,
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  Icon,
  Separator,
} from '@vulh/dsys';
import { Fragment } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { KIND_LABEL_KEYS } from '../constants';
import { MenuItem } from '../types';
import { ViewerMenuProps } from './types';

/** The phone long-press sheet (spec 7.5): the same rows as the right-click menu, as 44 px buttons. */
export function ActionSheet({ menu, items, onClose }: ViewerMenuProps) {
  const { t } = useTranslation();
  const { target } = menu;
  const type = target.kind === 'annotation' ? t(KIND_LABEL_KEYS[target.annotation.kind]) : t('viewer.menu.pageLabel');
  const page = target.kind === 'annotation' ? target.annotation.page : target.page;

  const row = (item: MenuItem, nested = false) => (
    <Button
      key={item.key}
      variant="ghost"
      disabled={item.disabled}
      className={cn(
        'h-11 w-full justify-start gap-3 text-base',
        nested && 'pl-10',
        item.destructive && 'text-destructive hover:bg-destructive/10 hover:text-destructive',
      )}
      onClick={() => {
        onClose();
        item.onSelect?.();
      }}
    >
      <Icon icon={item.icon} className="size-[18px]" />
      {item.label}
    </Button>
  );

  return (
    <Drawer open onOpenChange={(open) => !open && onClose()}>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>{type}</DrawerTitle>
          <DrawerDescription>{t('viewer.sheet.description', { type, page })}</DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col px-2">
          {items.map((item) => (
            <Fragment key={item.key}>
              {item.separated && <Separator className="my-1" />}
              {item.children ? (
                <>
                  <div className="flex h-11 items-center gap-3 px-3 text-base text-muted-foreground">
                    <Icon icon={item.icon} className="size-[18px]" />
                    {item.label}
                  </div>
                  {item.children.map((child) => row(child, true))}
                </>
              ) : (
                row(item)
              )}
            </Fragment>
          ))}
        </div>
        <DrawerFooter>
          <DrawerClose asChild>
            <Button variant="outline">{t('common.cancel')}</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}
