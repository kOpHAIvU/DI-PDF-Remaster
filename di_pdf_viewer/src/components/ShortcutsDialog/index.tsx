import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Heading,
  Kbd,
  KbdGroup,
} from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';
import { modifierKeyLabel } from '~/utils/keyboard';

import { DOCUMENT_SHORTCUTS, MOD_KEY, TOOL_SHORTCUTS } from './constants';
import { ShortcutItem, ShortcutsDialogProps } from './types';

function ShortcutSection({ title, items }: { title: string; items: readonly ShortcutItem[] }) {
  const { t } = useTranslation();
  const mod = modifierKeyLabel();

  return (
    <section className="flex flex-col gap-2">
      <Heading level={3} size="xs">
        {title}
      </Heading>
      <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        {items.map(({ labelKey, keys }) => (
          <div key={labelKey} className="flex h-7 items-center justify-between gap-4">
            <dt className="truncate text-sm">{t(labelKey)}</dt>
            <dd>
              <KbdGroup>
                {keys.map((key) => (
                  <Kbd key={key}>{key === MOD_KEY ? mod : key}</Kbd>
                ))}
              </KbdGroup>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Lists the viewer's keyboard shortcuts (spec 6.5). Viewers see only the document keys they can use. */
export function ShortcutsDialog({ open, onOpenChange, canEdit }: ShortcutsDialogProps) {
  const { t } = useTranslation();
  const documentItems = DOCUMENT_SHORTCUTS.filter((item) => canEdit || !item.editOnly);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>{t('shortcuts.title')}</DialogTitle>
          <DialogDescription>{t('shortcuts.description')}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-5">
          {canEdit && <ShortcutSection title={t('shortcuts.tools')} items={TOOL_SHORTCUTS} />}
          <ShortcutSection title={t('shortcuts.document')} items={documentItems} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
