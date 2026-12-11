import { faCloud, faFolder, faPlus } from '@fortawesome/free-solid-svg-icons';
import {
  Alert,
  AlertDescription,
  Button,
  DialogFooter,
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Icon,
  Input,
  Label,
  Spinner,
  Text,
} from '@vulh/dsys';
import { ReactNode, useEffect, useId, useMemo, useRef, useState } from 'react';

import { MERGE_MAX_FILES } from '~/constants/merge';
import { ROUTES } from '~/constants/routes';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import { formatBytes } from '~/utils/file';

import { DocumentPicker } from './DocumentPicker';
import { MergeRow } from './MergeRow';
import { MergeDialogProps } from './types';
import { useMergePlan } from './useMergePlan';

/**
 * Merge PDFs (docs/design/merge-pdf-spec.md 5.2): files top to bottom with page ranges, add more from your documents
 * or the computer, name the result, Merge. A dialog from `sm`, a drawer on phones. Escape or Cancel also aborts a
 * running merge.
 */
export function MergeDialog({ open, initialFiles, storageLeft, onClose, onMerged }: MergeDialogProps) {
  const { t, i18n } = useTranslation();
  const { isMobile } = useBreakpoint();
  const { navigate } = useAppNavigate();
  const plan = useMergePlan(open, initialFiles, storageLeft);
  const [pickerOpen, setPickerOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const nameId = useId();
  const room = MERGE_MAX_FILES - plan.items.length;
  const storedIds = useMemo(
    () => new Set(plan.items.flatMap((item) => (item.fileId ? [item.fileId] : []))),
    [plan.items],
  );

  // After a failed merge, focus goes to the first row with an error.
  const firstError = plan.items.find((item) => item.error)?.key;
  useEffect(() => {
    if (!firstError || plan.merging) return;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-merge-row="${firstError}"] input, [data-merge-row="${firstError}"] button`)
      ?.focus();
  }, [firstError, plan.merging]);

  const merge = async () => {
    const file = await plan.submit();
    if (file) onMerged(file, plan.items.length);
  };

  const summaryParts = [
    t('merge.summaryFiles', { count: plan.summary.files }),
    plan.summary.pages !== null ? t('merge.pageCount', { count: plan.summary.pages }) : null,
    t('merge.summarySize', { size: formatBytes(plan.summary.size, i18n.language) }),
    storageLeft !== null
      ? t('merge.summaryLeft', { size: formatBytes(Math.max(storageLeft, 0), i18n.language) })
      : null,
  ].filter(Boolean);

  const body = (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {plan.items.length > 0 && (
        <ol
          ref={listRef}
          className="flex max-h-[50vh] flex-col gap-2 overflow-y-auto"
          aria-label={t('merge.listLabel')}
        >
          {plan.items.map((item, index) => (
            <MergeRow
              key={item.key}
              item={item}
              position={index + 1}
              total={plan.items.length}
              locked={plan.merging}
              onMove={(delta) => plan.move(item.key, delta)}
              onRemove={() => plan.remove(item.key)}
              onRangeModeChange={(mode) => plan.setRangeMode(item.key, mode)}
              onRangeChange={(range) => plan.setRange(item.key, range)}
              onRangeBlur={() => plan.checkRange(item.key)}
            />
          ))}
        </ol>
      )}
      {plan.items.length < 2 && (
        <Text size="sm" variant="muted">
          {t('merge.needTwo')}
        </Text>
      )}
      <span className="sr-only" aria-live="polite">
        {plan.announcement}
      </span>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" className="self-start" disabled={plan.merging || room <= 0}>
            <Icon icon={faPlus} />
            {t('merge.addFiles')}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => setPickerOpen(true)}>
            <Icon icon={faCloud} />
            {t('merge.fromDocuments')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => fileInputRef.current?.click()}>
            <Icon icon={faFolder} />
            {t('merge.fromComputer')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        hidden
        tabIndex={-1}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = '';
          void plan.addLocal(files);
        }}
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={nameId}>{t('merge.name')}</Label>
        <Input
          id={nameId}
          value={plan.name}
          disabled={plan.merging}
          maxLength={255}
          onChange={(event) => plan.setName(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1">
        <Text size="xs" variant="muted" aria-live="polite">
          {summaryParts.join(' · ')}
        </Text>
        <Text size="xs" variant="muted">
          {t('merge.annotationsNote')}
        </Text>
      </div>

      {plan.alert && (
        <Alert variant="destructive">
          <AlertDescription className="flex flex-col items-start gap-1">
            {plan.alert.text}
            {plan.alert.storage && (
              <Button
                variant="link"
                size="sm"
                className="h-auto p-0"
                onClick={() => {
                  onClose();
                  navigate(ROUTES.FILES);
                }}
              >
                {t('merge.manageFiles')}
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );

  const actions: ReactNode = (
    <>
      <Button variant="ghost" onClick={onClose}>
        {t('common.cancel')}
      </Button>
      <Button disabled={!plan.canMerge} onClick={() => void merge()}>
        {plan.merging && <Spinner />}
        {plan.merging ? t('merge.merging') : t('merge.merge')}
      </Button>
    </>
  );

  const picker = (
    <DocumentPicker
      open={pickerOpen}
      excludeIds={storedIds}
      room={room}
      onOpenChange={setPickerOpen}
      onAdd={plan.addStored}
    />
  );

  if (isMobile) {
    return (
      <>
        <Drawer open={open} onOpenChange={(next) => !next && onClose()}>
          <DrawerContent className="flex max-h-[92vh] flex-col">
            <DrawerHeader>
              <DrawerTitle>{t('merge.title')}</DrawerTitle>
              <DrawerDescription>{t('merge.description')}</DrawerDescription>
            </DrawerHeader>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4">{body}</div>
            <DrawerFooter className="flex-row justify-end">{actions}</DrawerFooter>
          </DrawerContent>
        </Drawer>
        {picker}
      </>
    );
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
        <DialogContent closeLabel={t('common.close')} className="sm:max-w-[640px]">
          <DialogHeader>
            <DialogTitle>{t('merge.title')}</DialogTitle>
            <DialogDescription>{t('merge.description')}</DialogDescription>
          </DialogHeader>
          {body}
          <DialogFooter>{actions}</DialogFooter>
        </DialogContent>
      </Dialog>
      {picker}
    </>
  );
}
