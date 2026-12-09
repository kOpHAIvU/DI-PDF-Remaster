import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  Icon,
} from '@vulh/dsys';
import { Fragment } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { ViewerMenuProps } from './types';

/**
 * The right-click menu (spec 7.1–7.4): a dsys dropdown whose trigger is a zero-size box at the pointer, so Radix keeps
 * it on screen and handles focus, arrow keys, type-ahead and Esc.
 */
export function ViewerContextMenu({ menu, items, onClose }: ViewerMenuProps) {
  const { t } = useTranslation();
  const label = menu.target.kind === 'annotation' ? t('viewer.menu.label') : t('viewer.menu.pageLabel');

  return (
    <DropdownMenu open onOpenChange={(open) => !open && onClose()} modal={false}>
      <DropdownMenuTrigger asChild>
        <span aria-hidden className="pointer-events-none fixed size-0" style={{ left: menu.x, top: menu.y }} />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="start" collisionPadding={8} className="min-w-56" aria-label={label}>
        {items.map((item) => (
          <Fragment key={item.key}>
            {item.separated && <DropdownMenuSeparator />}
            {item.children ? (
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  <Icon icon={item.icon} className="text-muted-foreground" />
                  {item.label}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  {item.children.map((child) => (
                    <DropdownMenuItem key={child.key} onSelect={child.onSelect}>
                      <Icon icon={child.icon} className="text-muted-foreground" />
                      {child.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuSubContent>
              </DropdownMenuSub>
            ) : (
              <DropdownMenuItem
                disabled={item.disabled}
                variant={item.destructive ? 'destructive' : 'default'}
                onSelect={item.onSelect}
              >
                <Icon icon={item.icon} className={item.destructive ? undefined : 'text-muted-foreground'} />
                {item.label}
                {item.shortcut && <DropdownMenuShortcut>{item.shortcut}</DropdownMenuShortcut>}
              </DropdownMenuItem>
            )}
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
