import { faPlus } from '@fortawesome/free-solid-svg-icons';
import {
  Icon,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  cn,
  useSidebar,
} from '@vulh/dsys';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo, useState } from 'react';

import { StorageUsage } from '~/components/StorageUsage';
import { useLibrary } from '~/contexts/LibraryContext';
import { useTranslation } from '~/hooks/useTranslation';
import { indexFolders } from '~/utils/folderTree';

import { NAV_COUNT_MAX, NAV_ITEMS } from './constants';
import { FolderTreeItem } from './FolderTree';
import { AppSidebarProps } from './types';

/**
 * Dashboard sidebar (design spec 4): the five sections, the folder tree and the storage bar. Below `md`
 * dsys renders it as a `Sheet`, opened from the header.
 */
export function AppSidebar({ fullHeight = false }: AppSidebarProps) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { isMobile, setOpenMobile, state } = useSidebar();
  // Collapsed on desktop: touching the left edge slides the sidebar in over the page until the pointer leaves it.
  const [peek, setPeek] = useState(false);
  const collapsed = state === 'collapsed' && !isMobile;
  const peeking = collapsed && peek;
  const top = fullHeight ? 'top-0 h-svh' : 'top-[60px] h-[calc(100svh-60px)]';
  const library = useLibrary();
  const index = useMemo(() => indexFolders(library.folders), [library.folders]);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const roots = index.children.get(null) ?? [];
  const closeOnPhone = () => isMobile && setOpenMobile(false);
  // Nothing can be created in Trash or from search results, so New would only add a second primary action there.

  return (
    <>
      {collapsed && !peeking && (
        <div aria-hidden className={cn('fixed left-0 z-30 w-2', top)} onMouseEnter={() => setPeek(true)} />
      )}
      <Sidebar
        collapsible="offcanvas"
        className={cn(top, peeking && 'left-0! z-30 shadow-lg')}
        onMouseLeave={() => setPeek(false)}
        aria-label={t('nav.label')}
      >
        <SidebarContent>
          <nav aria-label={t('nav.label')}>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {NAV_ITEMS.map((item) => {
                    const count = item.countKey && library.counts ? library.counts[item.countKey] : 0;
                    return (
                      <SidebarMenuItem key={item.key}>
                        <SidebarMenuButton asChild isActive={item.match(pathname)} onClick={closeOnPhone}>
                          <Link href={item.href}>
                            <Icon icon={item.icon} />
                            <span>{t(item.labelKey)}</span>
                            {/* Read with the label: "Trash, 3 items". Zero shows nothing. */}
                            {count > 0 && <span className="sr-only">, {t('nav.itemCount', { count })}</span>}
                          </Link>
                        </SidebarMenuButton>
                        {count > 0 && (
                          <SidebarMenuBadge aria-hidden>
                            {count > NAV_COUNT_MAX ? `${NAV_COUNT_MAX}+` : count}
                          </SidebarMenuBadge>
                        )}
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>{t('nav.folders')}</SidebarGroupLabel>
              <SidebarGroupAction aria-label={t('folder.new')} onClick={() => library.openNewFolder(null)}>
                <Icon icon={faPlus} />
              </SidebarGroupAction>
              <SidebarGroupContent>
                <SidebarMenu onClick={closeOnPhone}>
                  {!library.foldersLoaded &&
                    Array.from({ length: 3 }, (_, position) => (
                      <SidebarMenuItem key={position}>
                        <SidebarMenuSkeleton showIcon />
                      </SidebarMenuItem>
                    ))}
                  {roots.map((folder) => (
                    <FolderTreeItem
                      key={folder.id}
                      folder={folder}
                      index={index}
                      activeFolderId={library.currentFolderId}
                      dropTarget={dropTarget}
                      onDropTargetChange={setDropTarget}
                    />
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </nav>
        </SidebarContent>

        {library.storage && (
          <SidebarFooter className="border-t p-4">
            <StorageUsage usage={library.storage} />
          </SidebarFooter>
        )}
      </Sidebar>
    </>
  );
}
