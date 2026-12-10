import { cn, Text } from '@vulh/dsys';
import Link from 'next/link';

import { FolderActionsMenu } from '~/components/FolderActionsMenu';
import { FolderIcon } from '~/components/FolderIcon';
import { ROUTES } from '~/constants/routes';
import { useTranslation } from '~/hooks/useTranslation';

import { FolderCardProps } from './types';
import { useFolderDropTarget } from '../hooks/useFolderDropTarget';

/**
 * A folder of My documents (design spec 5.3): 56 px, name and file count, ⋮ menu. Cards and folders can be dropped on
 * it; the folder itself can be dragged onto another folder.
 */
export function FolderCard({ folder, isDropTarget, onDropTargetChange }: FolderCardProps) {
  const { t } = useTranslation();
  const dnd = useFolderDropTarget(folder, onDropTargetChange);

  return (
    <div
      {...dnd}
      className={cn(
        'group relative flex h-14 items-center gap-3 rounded-lg border bg-card px-3.5 transition-shadow focus-within:ring-2 focus-within:ring-ring hover:shadow-sm',
        isDropTarget && 'bg-accent ring-2 ring-ring/50',
      )}
    >
      <FolderIcon color={folder.color} className="size-6 shrink-0" />
      <div className="grid min-w-0 flex-1">
        <Link
          href={ROUTES.FOLDER(folder.id)}
          className="truncate text-sm font-medium outline-none after:absolute after:inset-0 after:content-['']"
          title={folder.name}
        >
          {folder.name}
        </Link>
        <Text size="xs" variant="muted">
          {t('folder.files', { count: folder.fileCount })}
        </Text>
      </div>
      <FolderActionsMenu folder={folder} className="relative z-10" />
    </div>
  );
}
