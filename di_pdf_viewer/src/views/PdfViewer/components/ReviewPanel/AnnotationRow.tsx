import { faClone, faEllipsis, faPalette, faTrashCan } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Icon,
} from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';
import { formatDateTime, formatRelative } from '~/utils/date';

import { KIND_GROUP_BY_KIND, KIND_GROUPS, KIND_LABEL_KEYS } from './constants';
import { AnnotationRowProps } from './types';

/**
 * One annotation in the list (plan 5.4): a tile with its kind's icon in its colour, the excerpt, then
 * "Highlight · Gia Bao · 2 h ago". Clicking or Enter goes to it on the page; editors get a ⋯ menu.
 */
export function AnnotationRow({
  annotation,
  excerpt,
  isNew,
  selected,
  canEdit,
  tabIndex,
  onOpen,
  onEditStyle,
  onDuplicate,
  onDelete,
  onKeyDown,
}: AnnotationRowProps) {
  const { t, i18n } = useTranslation();
  const group = KIND_GROUPS.find((entry) => entry.id === KIND_GROUP_BY_KIND[annotation.kind]);
  const kindLabel = t(KIND_LABEL_KEYS[annotation.kind]);
  const color = annotation.style.color ?? annotation.style.fontColor ?? undefined;
  const meta = [kindLabel, annotation.author].filter(Boolean).join(' · ');

  return (
    <li
      className={cn(
        'group/row flex items-start gap-1 rounded-md pr-1 transition-colors',
        selected ? 'bg-accent text-accent-foreground' : 'hover:bg-muted',
      )}
    >
      <button
        type="button"
        data-annotation-row={annotation.id}
        tabIndex={tabIndex}
        aria-current={selected || undefined}
        onClick={onOpen}
        onKeyDown={onKeyDown}
        className="flex min-w-0 flex-1 items-start gap-3 rounded-md p-2 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span
          className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-background"
          style={color ? { color } : undefined}
        >
          {group && <Icon icon={group.icon} aria-hidden />}
          <span className="sr-only">{kindLabel}</span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="line-clamp-2 text-sm break-words text-foreground">{excerpt || kindLabel}</span>
          <span className={cn('truncate text-xs', selected ? 'text-accent-foreground' : 'text-muted-foreground')}>
            {meta}
            {annotation.modified && (
              <>
                {meta && ' · '}
                <time dateTime={annotation.modified} title={formatDateTime(annotation.modified, i18n.language)}>
                  {formatRelative(annotation.modified, i18n.language)}
                </time>
              </>
            )}
            {isNew && <span className="font-medium text-primary"> · {t('viewer.annotationsPanel.new')}</span>}
          </span>
        </span>
      </button>

      {canEdit && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              tabIndex={-1}
              className="mt-2 shrink-0 opacity-70 group-hover/row:opacity-100 focus-visible:opacity-100"
              aria-label={t('viewer.annotationsPanel.actions', { name: excerpt || kindLabel })}
            >
              <Icon icon={faEllipsis} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onEditStyle}>
              <Icon icon={faPalette} />
              {annotation.kind === 'note' ? t('viewer.menu.openNote') : t('viewer.menu.editStyle')}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={onDuplicate}>
              <Icon icon={faClone} />
              {t('viewer.menu.duplicate')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
              <Icon icon={faTrashCan} />
              {t('common.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}
