import { cn, Collapsible, CollapsibleContent, SidebarMenuButton, SidebarMenuItem, SidebarMenuSub } from '@vulh/dsys';
import Link from 'next/link';
import { DragEvent, useState } from 'react';

import { FolderActionsMenu } from '~/components/FolderActionsMenu';
import { FolderIcon } from '~/components/FolderIcon';
import { ROUTES } from '~/constants/routes';
import { useLibrary } from '~/contexts/LibraryContext';
import { DRAG_TYPE, readDragPayload } from '~/utils/dragPayload';
import { folderPath } from '~/utils/folderTree';

import { FolderFiles } from './FolderFiles';
import { FolderTreeItemProps } from './types';

/** One folder of the sidebar tree, its sub-folders and files in a `Collapsible`. Cards can be dropped on it. */
export function FolderTreeItem({ folder, index, activeFolderId, dropTarget, onDropTargetChange }: FolderTreeItemProps) {
  const { moveTo } = useLibrary();
  const children = index.children.get(folder.id) ?? [];
  const onActivePath = activeFolderId ? folderPath(activeFolderId, index).some((ref) => ref.id === folder.id) : false;
  // Open along the path to the folder being shown; going to another folder closes the rest.
  const isCurrent = activeFolderId === folder.id;
  const [open, setOpen] = useState(onActivePath);
  const [shownFolderId, setShownFolderId] = useState(activeFolderId);
  if (shownFolderId !== activeFolderId) {
    setShownFolderId(activeFolderId);
    setOpen(onActivePath);
  }

  const handleDragOver = (event: DragEvent) => {
    if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    onDropTargetChange(folder.id);
  };
  const handleDrop = (event: DragEvent) => {
    event.preventDefault();
    onDropTargetChange(null);
    const request = readDragPayload(event.dataTransfer);
    if (request) void moveTo(request, folder.id).catch(() => undefined);
  };

  const button = (
    <SidebarMenuButton
      asChild
      className={cn('h-8', dropTarget === folder.id && 'bg-sidebar-accent ring-2 ring-ring/50')}
      onDragOver={handleDragOver}
      onDragLeave={() => onDropTargetChange(null)}
      onDrop={handleDrop}
    >
      <Link
        href={ROUTES.FOLDER(folder.id)}
        onClick={() => setOpen((value) => !isCurrent || !value)}
        aria-expanded={children.length > 0 || folder.fileCount > 0 ? open : undefined}
      >
        <FolderIcon color={folder.color} open={open} />
        <span>{folder.name}</span>
      </Link>
    </SidebarMenuButton>
  );

  // Rename, colour, move and trash from the tree, like a folder card's menu; shows on hover (always on phones).
  const actions = <FolderActionsMenu folder={folder} trigger="sidebar" />;

  if (children.length === 0 && folder.fileCount === 0) {
    return (
      <SidebarMenuItem>
        {button}
        {actions}
      </SidebarMenuItem>
    );
  }

  return (
    <Collapsible open={open} onOpenChange={setOpen} asChild>
      <SidebarMenuItem>
        {button}
        {actions}
        <CollapsibleContent>
          <SidebarMenuSub className="mr-0 pr-0">
            {children.map((child) => (
              <FolderTreeItem
                key={child.id}
                folder={child}
                index={index}
                activeFolderId={activeFolderId}
                dropTarget={dropTarget}
                onDropTargetChange={onDropTargetChange}
              />
            ))}
            {folder.fileCount > 0 && <FolderFiles folderId={folder.id} />}
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}
