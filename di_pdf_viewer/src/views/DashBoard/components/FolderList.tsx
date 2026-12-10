import { Card, cn, Table, TableBody, TableCell, TableRow, Text } from '@vulh/dsys';
import Link from 'next/link';
import { useState } from 'react';

import { FolderActionsMenu } from '~/components/FolderActionsMenu';
import { FolderIcon } from '~/components/FolderIcon';
import { ROUTES } from '~/constants/routes';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

import { FolderListProps, FolderListRowProps } from './types';
import { useFolderDropTarget } from '../hooks/useFolderDropTarget';

/** List view's folders: one compact row each (icon, name, file count, ⋮), in their own card above the documents. */
export function FolderList({ folders }: FolderListProps) {
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  return (
    <Card className="overflow-hidden py-0">
      <Table>
        <TableBody>
          {folders.map((folder) => (
            <FolderListRow
              key={folder.id}
              folder={folder}
              isDropTarget={dropTarget === folder.id}
              onDropTargetChange={setDropTarget}
            />
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function FolderListRow({ folder, isDropTarget, onDropTargetChange }: FolderListRowProps) {
  const { t } = useTranslation();
  const { navigate } = useAppNavigate();
  const dnd = useFolderDropTarget(folder, onDropTargetChange);

  return (
    <TableRow
      {...dnd}
      className={cn('h-14 cursor-pointer', isDropTarget && 'bg-accent')}
      onClick={() => navigate(ROUTES.FOLDER(folder.id))}
    >
      <TableCell className="max-w-0 pl-4">
        <div className="flex min-w-0 items-center gap-3">
          <FolderIcon color={folder.color} className="size-6 shrink-0" />
          <Link
            href={ROUTES.FOLDER(folder.id)}
            className="truncate text-sm font-medium outline-none focus-visible:underline"
            title={folder.name}
            onClick={(event) => event.stopPropagation()}
          >
            {folder.name}
          </Link>
        </div>
      </TableCell>
      <TableCell className="w-32 text-right">
        <Text size="xs" variant="muted">
          {t('folder.files', { count: folder.fileCount })}
        </Text>
      </TableCell>
      <TableCell className="w-12" onClick={(event) => event.stopPropagation()}>
        <FolderActionsMenu folder={folder} />
      </TableCell>
    </TableRow>
  );
}
