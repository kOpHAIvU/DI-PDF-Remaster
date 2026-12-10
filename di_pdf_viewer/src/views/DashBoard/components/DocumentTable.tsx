import {
  Card,
  Checkbox,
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
import { writeDragPayload } from '~/utils/dragPayload';
import { formatBytes } from '~/utils/file';

import { AccessBadge } from './AccessBadge';
import { SKELETON_ROWS } from './constants';
import { DocumentActionsMenu } from './DocumentActionsMenu';
import { DocumentPreview } from './DocumentPreview';
import { LastOpened } from './LastOpened';
import { SharingSummary } from './SharingSummary';
import { StarButton } from './StarButton';
import { DocumentTableProps } from './types';

function SkeletonRows({ isWide }: { isWide: boolean }) {
  return (
    <>
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <TableRow key={index} aria-hidden="true">
          <TableCell />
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
 * List view. From `md`: thumbnail + name, access, sharing, last opened, size, ⋮. Sorting is in `ListToolbar`.
 * Below `md`: name with "size · access" under it, last opened, ⋮.
 */
export function DocumentTable({
  rows,
  isLoading,
  isDesc,
  allState,
  onToggleAll,
  isSelecting,
  isSelected,
  onToggleSelect,
  onOpen,
  onShare,
  onRename,
  onTrash,
  onMove,
  onRemoveFromRecent,
  onToggleStar,
  isStarred,
}: DocumentTableProps) {
  const { t, i18n } = useTranslation();
  const { md: isWide } = useBreakpoint();

  return (
    <Card className="overflow-hidden py-0">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10 pr-0 pl-4">
              <Checkbox
                checked={allState}
                onCheckedChange={onToggleAll}
                aria-label={t('dashboard.selection.selectAll')}
                className="translate-y-0.5"
              />
            </TableHead>
            <TableHead>{t('dashboard.fileName')}</TableHead>
            {isWide && <TableHead className="w-36">{t('dashboard.yourAccess')}</TableHead>}
            {isWide && <TableHead className="w-56">{t('dashboard.sharing')}</TableHead>}
            {/* Sorted from the toolbar's "Last opened" button; the header only reports the order. */}
            <TableHead className="w-32 md:w-40" aria-sort={isDesc ? 'descending' : 'ascending'}>
              {t('dashboard.lastOpened')}
            </TableHead>
            {isWide && <TableHead className="w-24 text-right">{t('dashboard.fileSize')}</TableHead>}
            <TableHead className="w-12">
              <span className="sr-only">{t('dashboard.actions.column')}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={row.fileId}
              data-state={isSelected(row.fileId) ? 'selected' : undefined}
              className="h-16 cursor-pointer"
              draggable={row.access === ACCESS.OWNER}
              onDragStart={(event) =>
                writeDragPayload(event.dataTransfer, {
                  files: [{ fileId: row.fileId, fileName: row.fileName, folderId: row.folderId ?? null }],
                  folders: [],
                })
              }
              // While selecting, a row click toggles its selection instead of opening the file.
              onClick={() => (isSelecting ? onToggleSelect(row.fileId) : onOpen(row.fileId))}
            >
              {/* The checkbox handles its own click; don't also open or toggle through the row. */}
              <TableCell className="pr-0 pl-4" onClick={(event) => event.stopPropagation()}>
                <Checkbox
                  checked={isSelected(row.fileId)}
                  onCheckedChange={() => onToggleSelect(row.fileId)}
                  aria-label={t('dashboard.selection.select', { name: row.fileName })}
                  className="translate-y-0.5"
                />
              </TableCell>
              <TableCell className="max-w-0">
                <div className="flex min-w-0 items-center gap-3">
                  <DocumentPreview src={row.thumbnailUrl} variant="thumb" />
                  <div className="grid min-w-0 gap-0.5">
                    <div className="flex min-w-0 items-center gap-1">
                      <Text weight="medium" size="sm" className="truncate" title={row.fileName}>
                        {row.fileName}
                      </Text>
                      <StarButton
                        fileName={row.fileName}
                        starred={isStarred(row)}
                        onToggle={() => onToggleStar(row)}
                        className="size-7 shrink-0"
                      />
                    </div>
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
                  onShare={onShare}
                  onRename={onRename}
                  onTrash={onTrash}
                  onMove={onMove}
                  onRemoveFromRecent={onRemoveFromRecent}
                  onToggleStar={onToggleStar}
                  isStarred={isStarred}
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
