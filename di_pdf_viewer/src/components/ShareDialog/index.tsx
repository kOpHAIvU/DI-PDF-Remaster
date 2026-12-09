import { faCircleCheck } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  Drawer,
  DrawerContent,
  DrawerDescription,
  Icon,
  Separator,
  Text,
} from '@vulh/dsys';
import { ReactNode, useState } from 'react';

import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';

import { FileCard } from './FileCard';
import { GeneralAccess } from './GeneralAccess';
import { InvitePanel } from './InvitePanel';
import { LinkCard } from './LinkCard';
import { PeopleList } from './PeopleList';
import { RestrictDialog } from './RestrictDialog';
import { ShareDialogProps } from './types';
import { useShareDialog } from './useShareDialog';

/**
 * Share a file (spec 6.6): file card, invite panel, people with access, general access and the link card. Every
 * change saves at once, so the footer only has Done. A dialog from `sm` up, a bottom sheet on phones.
 * Replaces `PermissionBox`; server rules are unchanged (file-roles B–E).
 */
export function ShareDialog({ file, preview, onClose, onChanged }: ShareDialogProps) {
  const { t } = useTranslation();
  const { sm } = useBreakpoint();
  const share = useShareDialog(file, onChanged);
  const [confirmingRestrict, setConfirmingRestrict] = useState(false);

  const body = (inDrawer: boolean): ReactNode => (
    <>
      <FileCard fileName={file.fileName} preview={preview} inDrawer={inDrawer} />
      {share.isPublic && (
        <InvitePanel fileId={file._id} ownerId={file.ownerId} people={share.people} onInvite={share.invite} />
      )}
      <PeopleList
        ownerId={file.ownerId}
        isPublic={share.isPublic}
        people={share.people}
        pending={share.pending}
        onRoleChange={(userId, role, name) => void share.changeRole(userId, role, name)}
        onRemove={share.remove}
      />
      <Separator />
      <GeneralAccess
        value={share.isPublic ? 'anyone' : 'restricted'}
        onChange={(value) => {
          if (value === 'anyone') void share.turnOnSharing();
          else setConfirmingRestrict(true);
        }}
      />
      {share.isPublic && share.links.length > 0 && <LinkCard fileId={file._id} links={share.links} />}
    </>
  );

  const footer = (
    <div className="flex items-center justify-between gap-3">
      <Text variant="muted" size="xs" className="flex items-center gap-1.5">
        <Icon icon={faCircleCheck} className="size-3" />
        {t('sharing.autosaved')}
      </Text>
      <Button onClick={onClose}>{t('common.done')}</Button>
    </div>
  );

  return (
    <>
      {sm ? (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
          <DialogContent
            closeLabel={t('common.close')}
            className="grid max-h-[90dvh] grid-cols-[minmax(0,1fr)] gap-[18px] overflow-y-auto p-6 sm:max-w-[600px]"
          >
            <DialogDescription className="sr-only">{t('sharing.description')}</DialogDescription>
            {body(false)}
            <div className="-mx-6 -mb-6 rounded-b-xl border-t bg-muted px-6 py-3.5">{footer}</div>
          </DialogContent>
        </Dialog>
      ) : (
        <Drawer open onOpenChange={(open) => !open && onClose()}>
          <DrawerContent className="max-h-[90dvh]">
            <DrawerDescription className="sr-only">{t('sharing.description')}</DrawerDescription>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-[18px] overflow-y-auto px-4 pt-2 pb-4">{body(true)}</div>
            <div className="sticky bottom-0 border-t bg-muted px-4 py-3">{footer}</div>
          </DrawerContent>
        </Drawer>
      )}

      <RestrictDialog
        open={confirmingRestrict}
        peopleCount={share.people.length}
        onCancel={() => setConfirmingRestrict(false)}
        onConfirm={() => {
          setConfirmingRestrict(false);
          void share.restrict();
        }}
      />
    </>
  );
}
