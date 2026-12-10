import { Card, Checkbox, cn, Text } from '@vulh/dsys';
import Link from 'next/link';

import { ROUTES } from '~/constants/routes';
import { useTranslation } from '~/hooks/useTranslation';
import { ACCESS } from '~/services/types';
import { writeDragPayload } from '~/utils/dragPayload';
import { formatBytes } from '~/utils/file';

import { AccessBadge } from './AccessBadge';
import { DocumentActionsMenu } from './DocumentActionsMenu';
import { DocumentPreview } from './DocumentPreview';
import { LastOpened } from './LastOpened';
import { SharingSummary } from './SharingSummary';
import { StarButton } from './StarButton';
import { DocumentCardProps } from './types';

/**
 * One file in the grid. The file name is a link stretched over the whole card, so the card opens the file on click
 * and Enter; the ⋮ menu and the access badge sit above it.
 */
export function DocumentCard({
  row,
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
}: DocumentCardProps) {
  const { t, i18n } = useTranslation();
  const isOwner = row.access === ACCESS.OWNER;

  return (
    <Card
      data-state={isSelected ? 'selected' : undefined}
      // Your own files can be dragged onto a folder; "Move to…" in the menu does the same from the keyboard.
      draggable={isOwner}
      aria-describedby={isOwner ? 'drag-hint' : undefined}
      onKeyDown={(event) => {
        // "M" moves the focused card: the keyboard twin of dragging it onto a folder.
        if (isOwner && event.key.toLowerCase() === 'm' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          onMove(row);
        }
      }}
      onDragStart={(event) => {
        writeDragPayload(event.dataTransfer, {
          files: [{ fileId: row.fileId, fileName: row.fileName, folderId: row.folderId ?? null }],
          folders: [],
        });
      }}
      className="group relative gap-0 overflow-hidden py-0 transition-shadow focus-within:ring-2 focus-within:ring-ring hover:shadow-md data-[state=selected]:ring-2 data-[state=selected]:ring-primary"
    >
      <DocumentPreview src={row.thumbnailUrl} variant="card" className="border-b" />
      {/* Shown on hover and focus, always while selecting, and always on touch screens (no hover there). */}
      <Checkbox
        checked={isSelected}
        onCheckedChange={() => onToggleSelect(row.fileId)}
        aria-label={t('dashboard.selection.select', { name: row.fileName })}
        className={cn(
          'absolute top-2.5 left-2.5 z-10 size-5 bg-card shadow-sm transition-opacity',
          !isSelecting &&
            'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100',
        )}
      />
      <StarButton
        fileName={row.fileName}
        starred={isStarred(row)}
        onToggle={() => onToggleStar(row)}
        className="absolute top-2 right-11 z-10 size-8 bg-background/80 backdrop-blur-xs hover:bg-card"
      />
      <DocumentActionsMenu
        row={row}
        isOwner={isOwner}
        onOpen={onOpen}
        onShare={onShare}
        onRename={onRename}
        onTrash={onTrash}
        onMove={onMove}
        onRemoveFromRecent={onRemoveFromRecent}
        onToggleStar={onToggleStar}
        isStarred={isStarred}
        className="absolute top-2 right-2 z-10 size-8 bg-card/80 backdrop-blur-xs hover:bg-card"
      />
      <div className="flex min-w-0 flex-col gap-1 p-3">
        <Link
          href={ROUTES.FILE.detail(row.fileId)}
          title={row.fileName}
          className="truncate text-sm font-medium outline-none after:absolute after:inset-0 after:content-['']"
          // While selecting, the card toggles its selection instead of opening the file.
          onClick={(event) => {
            if (!isSelecting) return;
            event.preventDefault();
            onToggleSelect(row.fileId);
          }}
        >
          {row.fileName}
        </Link>
        <Text variant="muted" size="xs" className="truncate">
          {formatBytes(row.fileSize, i18n.language)}
          {row.openedAt && ' · '}
          <LastOpened openedAt={row.openedAt} withPrefix />
        </Text>
        <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
          <SharingSummary sharing={row.sharing} />
          <AccessBadge row={row} className="shrink-0" />
        </div>
      </div>
    </Card>
  );
}
