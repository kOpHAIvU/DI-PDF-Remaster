import { faArrowDown, faArrowUp } from '@fortawesome/free-solid-svg-icons';
import {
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

import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import { ACCESS } from '~/services/types';
import { formatBytes } from '~/utils/file';

import { AccessBadge } from './AccessBadge';
import { SKELETON_ROWS } from './constants';
import { DocumentActionsMenu } from './DocumentActionsMenu';
import { DocumentPreview } from './DocumentPreview';
import { LastOpened } from './LastOpened';
import { SharingSummary } from './SharingSummary';
import { DocumentTableProps } from './types';

function SkeletonRows({ isWide }: { isWide: boolean }) {
  return (
    <>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <TableRow key={index} aria-hidden="true">
          <TableCell>
            <div className="flex items-center gap-3">
              <Skeleton className="h-11 w-8 rounded-sm" />
              <Skeleton className="h-4 w-3/5" />
            </div>
          </TableCell>
          {isWide && (
            <>
              <TableCell>
                <Skeleton className="h-5 w-18 rounded-md" />
              </TableCell>
              <TableCell>
                <Skeleton className="h-4 w-28" />
              </TableCell>
            </>
          )}
          <TableCell>
            <Skeleton className="h-4 w-20" />
          </TableCell>
          {isWide && (
            <TableCell>
              <Skeleton className="ml-auto h-4 w-12" />
            </TableCell>
          )}
          <TableCell />
        </TableRow>
      ))}
    </>
  );
}

/**
 * List view. From `md`: thumbnail + name, access, sharing, last opened (sortable), size, ⋮.
 * Below `md`: name with "size · access" under it, last opened, ⋮.
 */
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
  const { t, i18n } = useTranslation();
  const { md: isWide } = useBreakpoint();
  const lastOpened = t('dashboard.lastOpened');

  return (
    <Card className="overflow-hidden py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-4">{t('dashboard.fileName')}</TableHead>
            {isWide && <TableHead className="w-36">{t('dashboard.yourAccess')}</TableHead>}
            {isWide && <TableHead className="w-56">{t('dashboard.sharing')}</TableHead>}
            <TableHead className="w-32 md:w-40" aria-sort={isDesc ? 'descending' : 'ascending'}>
              <Button
                variant="ghost"
                size="sm"
                className="-ml-3"
                onClick={onToggleSort}
                aria-label={t('dashboard.sortBy', { field: lastOpened })}
              >
                {lastOpened}
                <Icon icon={isDesc ? faArrowDown : faArrowUp} size="xs" />
              </Button>
            </TableHead>
            {isWide && <TableHead className="w-24 text-right">{t('dashboard.fileSize')}</TableHead>}
            <TableHead className="w-12">
              <span className="sr-only">{t('dashboard.actions.column')}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.fileId} className="h-16 cursor-pointer" onClick={() => onOpen(row.fileId)}>
              <TableCell className="max-w-0 pl-4">
                <div className="flex min-w-0 items-center gap-3">
                  <DocumentPreview src={row.thumbnailUrl} variant="thumb" />
                  <div className="grid min-w-0 gap-0.5">
                    <Text weight="medium" size="sm" className="truncate" title={row.fileName}>
                      {row.fileName}
                    </Text>
                    {!isWide && (
                      <div className="flex min-w-0 items-center gap-2">
                        <Text variant="muted" size="xs" className="truncate">
                          {formatBytes(row.fileSize, i18n.language)}
                        </Text>
                        <AccessBadge row={row} className="shrink-0" />
                      </div>
                    )}
                  </div>
                </div>
              </TableCell>
              {isWide && (
                <TableCell>
                  <AccessBadge row={row} />
                </TableCell>
              )}
              {isWide && (
                <TableCell className="max-w-56">
                  <SharingSummary sharing={row.sharing} className="text-sm" />
                </TableCell>
              )}
              <TableCell>
                <Text size="sm">
                  <LastOpened openedAt={row.openedAt} />
                </Text>
              </TableCell>
              {isWide && (
                <TableCell className="text-right">
                  <Text variant="muted" size="sm">
                    {formatBytes(row.fileSize, i18n.language)}
                  </Text>
                </TableCell>
              )}
              <TableCell className="text-right">
                <DocumentActionsMenu
                  row={row}
                  isOwner={row.access === ACCESS.OWNER}
                  onOpen={onOpen}
                  onRename={onRename}
                  onDelete={onDelete}
                  onRemoveFromRecent={onRemoveFromRecent}
                />
              </TableCell>
            </TableRow>
          ))}
          {isLoading && rows.length === 0 && <SkeletonRows isWide={isWide} />}
        </TableBody>
      </Table>
    </Card>
  );
}
