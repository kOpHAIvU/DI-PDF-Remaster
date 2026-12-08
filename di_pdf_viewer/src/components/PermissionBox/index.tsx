import { faChevronDown, faCopy, faGlobe, faLock, faShareNodes } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Heading,
  Icon,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Separator,
  toast,
} from '@vulh/dsys';

import { AdminItem } from '~/components/AdminItem';
import { DialogIcon } from '~/components/DialogIcon';
import { PermissionError } from '~/components/Popup/PermissionError';
import { PermissionOnProcess } from '~/components/Popup/PermissionOnProcess';
import { PermissionSuccess } from '~/components/Popup/PermissionSuccess';
import { SearchUser } from '~/components/SearchUser';
import { UserItem } from '~/components/UserItem';
import { useTranslation } from '~/hooks/useTranslation';
import { ACCESS } from '~/services/types';
import { buildShareLink } from '~/utils/file';

import { PermissionBoxProps } from './types';
import { usePermissionSharing } from './usePermissionSharing';

function ShareLinkRow({ title, description, url }: { title: string; description: string; url: string }) {
  const { t } = useTranslation();

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    toast(t('sharing.linkCopied'), { duration: 1000 });
  };

  return (
    <Item size="sm" className="flex-nowrap px-2 py-2 hover:bg-accent">
      <ItemContent className="min-w-0 gap-0">
        <ItemTitle>{title}</ItemTitle>
        <ItemDescription className="text-xs">{description}</ItemDescription>
      </ItemContent>
      <ItemActions>
        <Button variant="ghost" size="icon-sm" aria-label={title} onClick={() => void copy()}>
          <Icon icon={faCopy} />
        </Button>
      </ItemActions>
    </Item>
  );
}

function VisibilityMenu({ isPublic, onChange }: { isPublic: boolean; onChange: (isPublic: boolean) => void }) {
  const { t } = useTranslation();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" size="sm">
          <Icon icon={isPublic ? faGlobe : faLock} className={isPublic ? 'text-info' : 'text-destructive'} />
          {isPublic ? t('sharing.public') : t('sharing.private')}
          <Icon icon={faChevronDown} size="xs" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="min-w-[150px]">
        <DropdownMenuItem onClick={() => onChange(true)}>
          <Icon icon={faGlobe} className="text-info" />
          {t('sharing.public')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onChange(false)}>
          <Icon icon={faLock} className="text-destructive" />
          {t('sharing.private')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function PermissionBox({ pdfData, onClose, onSaved }: PermissionBoxProps) {
  const { t } = useTranslation();
  const sharing = usePermissionSharing(pdfData, () => {
    onSaved();
    onClose();
  });

  const editorLink = sharing.links.find((link) => link.access === ACCESS.EDIT) ?? sharing.links[0];
  const viewerLink = sharing.links.find((link) => link.access === ACCESS.VIEW) ?? sharing.links[1];
  const showLinks = sharing.isPublic && sharing.links.length > 0;

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DialogContent closeLabel={t('common.close')} className="max-h-[90vh] overflow-y-auto sm:max-w-[550px]">
          <DialogHeader>
            <DialogIcon icon={faShareNodes} tone="primary" />
            <DialogTitle className="truncate pr-6">{t('sharing.title', { fileName: pdfData.fileName })}</DialogTitle>
          </DialogHeader>

          {sharing.isPublic && (
            <SearchUser fileId={pdfData._id} sharedUsers={sharing.sharedUsers} onSelect={sharing.addUser} />
          )}

          <AdminItem ownerId={pdfData.ownerId} />

          {/* Invited users show whenever sharing is on, so a picked user's role can be set before saving. */}
          {sharing.isPublic && sharing.sharedUsers.length > 0 && (
            <ItemGroup className="max-h-[200px] overflow-y-auto rounded-lg border px-3">
              {sharing.sharedUsers.map((user) => (
                <UserItem key={user.userId} sharedUser={user} onAccessChange={sharing.changeAccess} />
              ))}
            </ItemGroup>
          )}

          {showLinks && (
            <>
              <Separator />

              <div className="flex flex-col gap-1">
                <Heading level={3} size="xs">
                  {t('sharing.publicAccess')}
                </Heading>
                <ShareLinkRow
                  title={t('sharing.editorLink')}
                  description={t('sharing.editorLinkDescription')}
                  url={buildShareLink(pdfData._id, editorLink?.token)}
                />
                <ShareLinkRow
                  title={t('sharing.viewerLink')}
                  description={t('sharing.viewerLinkDescription')}
                  url={buildShareLink(pdfData._id, viewerLink?.token)}
                />
              </div>
            </>
          )}

          <DialogFooter className="flex-row flex-wrap items-center justify-between gap-2 sm:justify-between">
            <VisibilityMenu isPublic={sharing.isPublic} onChange={(next) => void sharing.changeVisibility(next)} />
            <Button onClick={() => void sharing.save()} loading={sharing.isSaving}>
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {sharing.saveSuccess.visible && <PermissionSuccess />}
      {sharing.saveError.visible && <PermissionError />}
      {sharing.isSaving && <PermissionOnProcess />}
    </>
  );
}
