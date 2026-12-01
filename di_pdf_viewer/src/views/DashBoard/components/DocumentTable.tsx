import { faArrowDown, faArrowUp } from '@fortawesome/free-solid-svg-icons';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Card,
  Icon,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
} from '@vulh/dsys';

import { useAuth } from '~/contexts/AuthContext';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import { getAvatarUrl } from '~/utils/user';

import { SKELETON_ROWS } from './constants';
import { DocumentActionsMenu } from './DocumentActionsMenu';
import { DocumentTableProps } from './types';

function SkeletonRows({ showOwner }: { showOwner: boolean }) {
  return (
    <>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <TableRow key={index}>
          <TableCell>
            <Skeleton className="h-4 w-3/4" />
          </TableCell>
          {showOwner && (
            <TableCell>
              <div className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-4 w-24" />
              </div>
            </TableCell>
          )}
          <TableCell>
            <Skeleton className="mb-1 h-4 w-20" />
            <Skeleton className="h-3 w-16" />
          </TableCell>
          <TableCell />
        </TableRow>
      ))}
    </>
  );
}

export function DocumentTable({
  rows,
  isLoading,
  isDesc,
  onToggleSort,
  onOpen,
  onRename,
  onDelete,
  onRemoveFromRecent,
}: DocumentTableProps) {
  const { t } = useTranslation();
  const { profile } = useAuth();
  // Phones drop the owner column; the owner moves under the file name instead.
  const { md: showOwner } = useBreakpoint();

  return (
    <Card className="overflow-hidden py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="md:w-1/2">{t('dashboard.fileName')}</TableHead>
            {showOwner && <TableHead className="w-[35%]">{t('dashboard.documentOwner')}</TableHead>}
            <TableHead className="w-28 md:w-[15%]">
              <Button variant="ghost" size="sm" className="-ml-3" onClick={onToggleSort}>
                {t('dashboard.lastUpdated')}
                <Icon icon={isDesc ? faArrowUp : faArrowDown} size="xs" />
              </Button>
            </TableHead>
            <TableHead className="w-12">
              <span className="sr-only">{t('dashboard.actions.column')}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.fileId} className="h-16 cursor-pointer" onClick={() => onOpen(row.fileId)}>
              <TableCell className="max-w-0 whitespace-normal md:max-w-none">
                <Text weight="medium" className="truncate md:whitespace-normal">
                  {row.filename}
                </Text>
                {!showOwner && (
                  <Text variant="muted" size="xs" className="truncate">
                    {row.ownerName} {row.ownerId === profile?._id && t('common.you')}
                  </Text>
                )}
              </TableCell>
              {showOwner && (
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="size-8">
                      <AvatarImage src={getAvatarUrl(row.avatar)} alt="" />
                      <AvatarFallback />
                    </Avatar>
                    <Text>
                      {row.ownerName} {row.ownerId === profile?._id && t('common.you')}
                    </Text>
                  </div>
                </TableCell>
              )}
              <TableCell>
                <Text>{row.date}</Text>
                <Text variant="muted" size="xs">
                  {row.time}
                </Text>
              </TableCell>
              <TableCell className="text-right">
                <DocumentActionsMenu
                  row={row}
                  isOwner={!!profile && row.ownerId === profile._id}
                  onOpen={onOpen}
                  onRename={onRename}
                  onDelete={onDelete}
                  onRemoveFromRecent={onRemoveFromRecent}
                />
              </TableCell>
            </TableRow>
          ))}
          {isLoading && rows.length === 0 && <SkeletonRows showOwner={showOwner} />}
        </TableBody>
      </Table>
    </Card>
  );
}
