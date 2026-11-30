import { faChevronDown, faCopy, faGlobe, faLock, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Bounce, toast, ToastContainer } from 'react-toastify';

import { AdminItem } from '~/components/AdminItem';
import { PermissionError } from '~/components/Popup/PermissionError';
import { PermissionOnProcess } from '~/components/Popup/PermissionOnProcess';
import { PermissionSuccess } from '~/components/Popup/PermissionSuccess';
import { SearchUser } from '~/components/SearchUser';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { UserItem } from '~/components/UserItem';
import { useTranslation } from '~/hooks/useTranslation';
import { ACCESS, PdfData } from '~/services/types';
import { buildShareLink } from '~/utils/file';

import { usePermissionSharing } from './usePermissionSharing';

const TOAST_AUTO_CLOSE_MS = 1000;

function ShareLinkRow({ title, description, url }: { title: string; description: string; url: string }) {
  const { t } = useTranslation();

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    toast(t('sharing.linkCopied'));
  };

  return (
    <div className="flex items-center justify-between rounded-lg p-2.5 transition-colors hover:bg-accent/60">
      <div>
        <h2 className="text-[1.4rem] font-medium text-foreground">{title}</h2>
        <p className="text-[1.2rem] font-normal text-muted-foreground">{description}</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        aria-label={title}
        className="h-8 w-8 text-muted-foreground hover:text-foreground"
        onClick={() => void copy()}
      >
        <FontAwesomeIcon icon={faCopy} />
      </Button>
    </div>
  );
}

function VisibilityMenu({ isPublic, onChange }: { isPublic: boolean; onChange: (isPublic: boolean) => void }) {
  const { t } = useTranslation();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2 rounded-lg border border-input bg-secondary px-3 py-2 text-[1.4rem] font-medium text-secondary-foreground shadow-sm hover:bg-secondary/80"
        >
          <FontAwesomeIcon
            icon={isPublic ? faGlobe : faLock}
            className={isPublic ? 'text-[#38bdf8]' : 'text-destructive'}
          />
          <span>{isPublic ? t('sharing.public') : t('sharing.private')}</span>
          <FontAwesomeIcon icon={faChevronDown} className="ml-1 h-3 w-3" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side="top" className="min-w-[150px]">
        <DropdownMenuItem className="gap-2.5 text-[1.4rem]" onClick={() => onChange(true)}>
          <FontAwesomeIcon icon={faGlobe} className="text-[#38bdf8]" />
          {t('sharing.public')}
        </DropdownMenuItem>
        <DropdownMenuItem className="gap-2.5 text-[1.4rem]" onClick={() => onChange(false)}>
          <FontAwesomeIcon icon={faLock} className="text-destructive" />
          {t('sharing.private')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface PermissionBoxProps {
  pdfData: PdfData;
  onClose: () => void;
  /** Called after permissions were saved successfully (the viewer refreshes the file metadata). */
  onSaved: () => void;
}

export function PermissionBox({ pdfData, onClose, onSaved }: PermissionBoxProps) {
  const { t } = useTranslation();
  const sharing = usePermissionSharing(pdfData, () => {
    onSaved();
    onClose();
  });

  const editorLink = sharing.links.find((link) => link.access === ACCESS.EDIT) ?? sharing.links[0];
  const viewerLink = sharing.links.find((link) => link.access === ACCESS.VIEW) ?? sharing.links[1];
  const showSharing = sharing.isPublic && sharing.links.length > 0;

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className="relative flex w-[90vw] max-w-[550px] flex-col gap-3 rounded-2xl border-2 border-brand bg-card p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h1 className="truncate text-[2rem] font-semibold text-foreground">
            {t('sharing.title', { fileName: pdfData.fileName })}
          </h1>
          <button
            type="button"
            aria-label="Close"
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:text-destructive"
            onClick={onClose}
          >
            <FontAwesomeIcon icon={faXmark} className="h-5 w-5" />
          </button>
        </div>

        {sharing.isPublic && (
          <SearchUser fileId={pdfData._id} sharedUsers={sharing.sharedUsers} onSelect={sharing.addUser} />
        )}

        <AdminItem ownerId={pdfData.ownerId} />

        {showSharing && (
          <>
            {sharing.sharedUsers.length > 0 && (
              <div className="max-h-[160px] overflow-y-auto rounded-lg border border-border p-2">
                {sharing.sharedUsers.map((user) => (
                  <UserItem key={user.userId} sharedUser={user} onAccessChange={sharing.changeAccess} />
                ))}
              </div>
            )}

            <div className="mt-1 flex flex-col gap-2 text-[1.5rem] font-semibold">
              <span>{t('sharing.publicAccess')}</span>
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

        <div className="relative mt-3 flex items-center justify-between">
          <VisibilityMenu isPublic={sharing.isPublic} onChange={(next) => void sharing.changeVisibility(next)} />
          <Button
            variant="brand"
            className="font-semibold"
            onClick={() => void sharing.save()}
            disabled={sharing.isSaving}
          >
            {t('common.save')}
          </Button>
        </div>
      </div>

      {sharing.saveSuccess.visible && <PermissionSuccess onClose={sharing.saveSuccess.hide} />}
      {sharing.saveError.visible && <PermissionError onClose={sharing.saveError.hide} />}
      {sharing.isSaving && <PermissionOnProcess saveProgress={sharing.saveProgress} />}
      <ToastContainer
        position="bottom-right"
        autoClose={TOAST_AUTO_CLOSE_MS}
        closeOnClick={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
        transition={Bounce}
      />
    </div>
  );
}
