import { faArrowDown, faArrowUp, faFilePdf, faXmark } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  cn,
  Icon,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Text,
} from '@vulh/dsys';
import { useId } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { formatBytes } from '~/utils/file';

import { PREVIEW_CLASS, RANGE_ALL, RANGE_CUSTOM } from './constants';
import { MergeRowProps } from './types';

/**
 * One file of the merge (spec 5.2): position, preview, name with pages and size, the Pages choice, and Move up,
 * Move down and Remove, each named with the file. Below 560 px the Pages control wraps under the name.
 */
export function MergeRow({
  item,
  position,
  total,
  locked,
  onMove,
  onRemove,
  onRangeModeChange,
  onRangeChange,
  onRangeBlur,
}: MergeRowProps) {
  const { t, i18n } = useTranslation();
  const errorId = useId();
  const rangeId = useId();
  const meta = [
    item.pageCount !== null ? t('merge.pageCount', { count: item.pageCount }) : null,
    item.source === 'upload' ? t('merge.fromYourComputer') : formatBytes(item.size, i18n.language),
  ].filter(Boolean);

  return (
    <li
      data-merge-row={item.key}
      className={cn('flex flex-col gap-2 rounded-lg border p-2', item.error && 'border-destructive')}
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="w-4 shrink-0 text-center text-xs font-medium text-muted-foreground">{position}</span>
        <div
          className={cn(
            PREVIEW_CLASS,
            'flex shrink-0 items-center justify-center overflow-hidden rounded border bg-muted',
          )}
        >
          {item.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- object URLs and presigned previews
            <img src={item.thumbnailUrl} alt="" className="size-full object-cover object-top" />
          ) : (
            <Icon icon={faFilePdf} className="text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1 basis-40">
          <Text size="sm" weight="medium" className="truncate" title={item.name}>
            {item.name}
          </Text>
          <Text size="xs" variant="muted">
            {meta.join(' · ')}
          </Text>
        </div>
        <div className="flex items-center gap-1 max-[559px]:order-last max-[559px]:w-full">
          <Select
            value={item.rangeMode === 'custom' ? RANGE_CUSTOM : RANGE_ALL}
            disabled={locked}
            onValueChange={(value) => onRangeModeChange(value === RANGE_CUSTOM ? 'custom' : 'all')}
          >
            <SelectTrigger size="sm" className="w-36" aria-label={t('merge.pagesOf', { name: item.name })}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={RANGE_ALL}>{t('merge.allPages')}</SelectItem>
              <SelectItem value={RANGE_CUSTOM}>{t('merge.customRange')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex shrink-0 items-center">
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={locked || position === 1}
            aria-label={t('merge.moveUp', { name: item.name })}
            onClick={() => onMove(-1)}
          >
            <Icon icon={faArrowUp} />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={locked || position === total}
            aria-label={t('merge.moveDown', { name: item.name })}
            onClick={() => onMove(1)}
          >
            <Icon icon={faArrowDown} />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={locked}
            aria-label={t('merge.remove', { name: item.name })}
            onClick={onRemove}
          >
            <Icon icon={faXmark} />
          </Button>
        </div>
      </div>

      {item.rangeMode === 'custom' && (
        <div className="flex flex-col gap-1 pl-7">
          <label htmlFor={rangeId} className="sr-only">
            {t('merge.pagesOf', { name: item.name })}
          </label>
          <Input
            id={rangeId}
            value={item.range}
            disabled={locked}
            placeholder={t('merge.rangePlaceholder')}
            aria-invalid={!!item.error}
            aria-describedby={item.error ? errorId : undefined}
            onChange={(event) => onRangeChange(event.target.value)}
            onBlur={onRangeBlur}
            className="h-8 max-w-60"
          />
        </div>
      )}
      {item.error && (
        <Text id={errorId} size="xs" className="pl-7 text-destructive" role="alert">
          {item.error}
        </Text>
      )}
    </li>
  );
}
