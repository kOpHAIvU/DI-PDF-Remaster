import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Icon,
  Input,
  ScrollArea,
  Spinner,
  Text,
} from '@vulh/dsys';
import { useEffect, useMemo, useState } from 'react';

import { MERGE_PICKER_LIMIT } from '~/constants/merge';
import { useTranslation } from '~/hooks/useTranslation';
import { documentService } from '~/services/documentService';
import { LibraryItem } from '~/services/types';
import { formatBytes } from '~/utils/file';

import { DocumentPickerProps } from './types';

/** "From your documents" (spec 5.2): your Recent files with a search box and checkboxes, "Add N files". */
export function DocumentPicker({ open, excludeIds, room, onOpenChange, onAdd }: DocumentPickerProps) {
  const { t, i18n } = useTranslation();
  const [rows, setRows] = useState<LibraryItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setPicked([]);
    setFailed(false);
    documentService
      .getRecentDocuments({ page: 1, limit: MERGE_PICKER_LIMIT, isDesc: true })
      .then((page) => setRows(page.rows))
      .catch(() => setFailed(true));
  }, [open]);

  const shown = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase(i18n.language);
    return (rows ?? []).filter((row) => !needle || row.fileName.toLocaleLowerCase(i18n.language).includes(needle));
  }, [rows, query, i18n.language]);

  const toggle = (fileId: string, on: boolean) =>
    setPicked((current) => (on ? [...current, fileId] : current.filter((id) => id !== fileId)));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent closeLabel={t('common.close')} className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle>{t('merge.fromDocuments')}</DialogTitle>
          <DialogDescription>{t('merge.pickerHint', { count: room })}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Icon
            icon={faMagnifyingGlass}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('merge.searchPlaceholder')}
            aria-label={t('merge.searchPlaceholder')}
            className="pl-9"
          />
        </div>
        <ScrollArea className="h-72 rounded-md border">
          {!rows && !failed && (
            <div className="flex justify-center py-10" role="status" aria-label={t('common.loading')}>
              <Spinner />
            </div>
          )}
          {failed && (
            <Text size="sm" className="p-4 text-destructive" role="alert">
              {t('merge.errors.pickerFailed')}
            </Text>
          )}
          {rows && shown.length === 0 && (
            <Text size="sm" variant="muted" className="p-4">
              {t('merge.noMatches')}
            </Text>
          )}
          <ul className="flex flex-col p-1">
            {shown.map((row) => {
              const already = excludeIds.has(row.fileId);
              const checked = already || picked.includes(row.fileId);
              const full = !checked && picked.length >= room;
              const id = `merge-pick-${row.fileId}`;
              return (
                <li key={row.fileId}>
                  <label
                    htmlFor={id}
                    className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-muted has-[:disabled]:cursor-default has-[:disabled]:opacity-60"
                  >
                    <Checkbox
                      id={id}
                      checked={checked}
                      disabled={already || full}
                      onCheckedChange={(value) => toggle(row.fileId, value === true)}
                    />
                    <span className="min-w-0 flex-1">
                      <Text size="sm" className="truncate">
                        {row.fileName}
                      </Text>
                      <Text size="xs" variant="muted">
                        {already ? t('merge.alreadyAdded') : formatBytes(row.fileSize, i18n.language)}
                      </Text>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </ScrollArea>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            disabled={picked.length === 0}
            onClick={() => {
              onAdd((rows ?? []).filter((row) => picked.includes(row.fileId)));
              onOpenChange(false);
            }}
          >
            {t('merge.addN', { count: picked.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
