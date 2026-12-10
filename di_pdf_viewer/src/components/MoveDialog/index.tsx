import { faChevronDown, faChevronRight, faFolder, faFolderOpen, faPlus } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  cn,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  Input,
  ScrollArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@vulh/dsys';
import { FormEvent, KeyboardEvent, useMemo, useRef, useState } from 'react';

import { FOLDER_NAME_MAX } from '~/constants/organize';
import { useTranslation } from '~/hooks/useTranslation';
import { FolderIndex, indexFolders, moveBlock } from '~/utils/folderTree';

import { BLOCK_REASON_KEYS, TREE_INDENT_PX } from './constants';
import { MoveDialogProps, TreeRow } from './types';

function visibleRows(index: FolderIndex, expanded: Set<string>, rootLabel: string): TreeRow[] {
  const rows: TreeRow[] = [
    { id: null, name: rootLabel, level: 0, hasChildren: (index.children.get(null) ?? []).length > 0 },
  ];
  const walk = (parent: string | null, level: number) => {
    for (const folder of index.children.get(parent) ?? []) {
      const hasChildren = (index.children.get(folder.id) ?? []).length > 0;
      rows.push({ id: folder.id, name: folder.name, level, hasChildren });
      if (hasChildren && expanded.has(folder.id)) walk(folder.id, level + 1);
    }
  };
  walk(null, 1);
  return rows;
}

/**
 * "Move to…": the keyboard and touch path for everything drag and drop does. The folder tree is a `role="tree"`:
 * ↑ ↓ move, → ← expand and collapse, Enter or Space picks. Invalid targets are disabled with a tooltip saying why.
 */
export function MoveDialog(props: MoveDialogProps) {
  const { t } = useTranslation();
  const { open, title, description, onCancel } = props;

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent closeLabel={t('common.close')} className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="truncate">{description}</DialogDescription>
        </DialogHeader>
        {open && <MoveTree {...props} />}
      </DialogContent>
    </Dialog>
  );
}

function MoveTree({
  folders,
  movingFolderIds,
  currentParent,
  isBusy,
  onCancel,
  onMove,
  onCreateFolder,
}: MoveDialogProps) {
  const { t } = useTranslation();
  const index = useMemo(() => indexFolders(folders), [folders]);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<string | null | undefined>(undefined);
  const [focused, setFocused] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const treeRef = useRef<HTMLUListElement>(null);

  const rows = visibleRows(index, expanded, t('nav.myFiles'));
  const blockOf = (id: string | null) => moveBlock(id, { folderIds: movingFolderIds, currentParent }, index);
  const canMove = selected !== undefined && !blockOf(selected);

  const focusRow = (id: string | null) => {
    setFocused(id);
    treeRef.current?.querySelector<HTMLElement>(`[data-id="${id ?? 'root'}"]`)?.focus();
  };

  const toggle = (id: string, open?: boolean) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (open ?? !next.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });

  const handleKeyDown = (event: KeyboardEvent<HTMLLIElement>, row: TreeRow, position: number) => {
    if (event.key === 'ArrowDown' && position < rows.length - 1) focusRow(rows[position + 1].id);
    else if (event.key === 'ArrowUp' && position > 0) focusRow(rows[position - 1].id);
    else if (event.key === 'ArrowRight' && row.id && row.hasChildren) toggle(row.id, true);
    else if (event.key === 'ArrowLeft' && row.id && expanded.has(row.id)) toggle(row.id, false);
    else if ((event.key === 'Enter' || event.key === ' ') && !blockOf(row.id)) setSelected(row.id);
    else return;
    event.preventDefault();
  };

  const createHere = async (event: FormEvent) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const parent = selected ?? null;
    const created = await onCreateFolder(name, parent);
    if (!created) return;
    if (parent) toggle(parent, true);
    setCreating(false);
    setNewName('');
    setSelected(created.id);
  };

  return (
    <div className="flex flex-col gap-4">
      <ScrollArea className="max-h-80 rounded-lg border">
        <ul ref={treeRef} role="tree" aria-label={t('move.tree')} className="flex flex-col p-1">
          {rows.map((row, position) => {
            const block = blockOf(row.id);
            const isSelected = selected === row.id;
            const item = (
              <li
                key={row.id ?? 'root'}
                data-id={row.id ?? 'root'}
                role="treeitem"
                aria-level={row.level + 1}
                aria-selected={isSelected}
                aria-disabled={!!block}
                aria-expanded={row.id && row.hasChildren ? expanded.has(row.id) : undefined}
                tabIndex={focused === row.id ? 0 : -1}
                onFocus={() => setFocused(row.id)}
                onKeyDown={(event) => handleKeyDown(event, row, position)}
                onClick={() => !block && setSelected(row.id)}
                style={{ paddingLeft: 8 + row.level * TREE_INDENT_PX }}
                className={cn(
                  'flex h-9 cursor-pointer items-center gap-2 rounded-md pr-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isSelected ? 'bg-accent text-accent-foreground' : 'hover:bg-muted',
                  block && 'cursor-not-allowed text-muted-foreground hover:bg-transparent',
                )}
              >
                {row.id && row.hasChildren ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    tabIndex={-1}
                    aria-hidden
                    className="size-5"
                    onClick={(event) => {
                      event.stopPropagation();
                      toggle(row.id as string);
                    }}
                  >
                    <Icon icon={expanded.has(row.id) ? faChevronDown : faChevronRight} className="size-3" />
                  </Button>
                ) : (
                  <span className="size-5" aria-hidden />
                )}
                <Icon
                  icon={row.id === null ? faFolderOpen : faFolder}
                  className={block ? 'text-muted-foreground' : 'text-primary'}
                />
                <span className="truncate">{row.name}</span>
                {block === 'current' && <span className="text-xs text-muted-foreground">{t('move.current')}</span>}
              </li>
            );
            return block && block !== 'current' ? (
              <Tooltip key={row.id ?? 'root'}>
                <TooltipTrigger asChild>{item}</TooltipTrigger>
                <TooltipContent>{t(BLOCK_REASON_KEYS[block])}</TooltipContent>
              </Tooltip>
            ) : (
              item
            );
          })}
        </ul>
      </ScrollArea>

      {creating ? (
        <form onSubmit={(event) => void createHere(event)} className="flex items-center gap-2">
          <Input
            value={newName}
            autoFocus
            maxLength={FOLDER_NAME_MAX}
            aria-label={t('folder.name')}
            placeholder={t('folder.untitled')}
            onChange={(event) => setNewName(event.target.value)}
            onKeyDown={(event) => event.key === 'Escape' && (event.stopPropagation(), setCreating(false))}
          />
          <Button type="submit" size="sm" variant="outline" disabled={!newName.trim() || newName.includes('/')}>
            {t('folder.create')}
          </Button>
        </form>
      ) : (
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setCreating(true)}>
          <Icon icon={faPlus} />
          {t('move.newFolderHere')}
        </Button>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={isBusy}>
          {t('common.cancel')}
        </Button>
        <Button
          type="button"
          loading={isBusy}
          disabled={!canMove}
          onClick={() => selected !== undefined && onMove(selected)}
        >
          {t('move.here')}
        </Button>
      </DialogFooter>
    </div>
  );
}
