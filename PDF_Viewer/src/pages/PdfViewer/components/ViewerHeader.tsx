import {
  faArrowLeft,
  faArrowUpFromBracket,
  faCloud,
  faCloudArrowUp,
  faDownload,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import { Button } from '~/components/ui/button';
import { useTranslation } from '~/hooks/useTranslation';
import { cn } from '~/lib/utils';

interface ViewerHeaderProps {
  fileName: string;
  canEdit: boolean;
  canShare: boolean;
  isSaving: boolean;
  onBack: () => void;
  onSave: () => void;
  onDownload: () => void;
  onShare: () => void;
}

export function ViewerHeader({
  fileName,
  canEdit,
  canShare,
  isSaving,
  onBack,
  onSave,
  onDownload,
  onShare,
}: ViewerHeaderProps) {
  const { t } = useTranslation();

  return (
    <div className="flex h-[60px] w-full items-center justify-between border-b border-border bg-card px-5 shadow-sm">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" aria-label="Back" className="h-9 w-9 rounded-full" onClick={onBack}>
          <FontAwesomeIcon icon={faArrowLeft} className="h-4 w-4" />
        </Button>
        <h2 className="max-w-[50vw] truncate text-[1.8rem] font-semibold text-foreground">{fileName}</h2>
      </div>

      <div className="flex items-center gap-2.5">
        {canEdit && (
          <Button
            variant={isSaving ? 'brand' : 'outline'}
            size="sm"
            className={cn('gap-2 font-medium', isSaving && 'bg-brand text-black')}
            onClick={onSave}
          >
            <FontAwesomeIcon icon={isSaving ? faCloudArrowUp : faCloud} className={cn(isSaving && 'animate-bounce')} />
            <span>{t('common.save')}</span>
          </Button>
        )}

        <Button variant="outline" size="sm" className="gap-2 font-medium" onClick={onDownload}>
          <FontAwesomeIcon icon={faDownload} />
          <span>{t('common.download')}</span>
        </Button>

        {canShare && (
          <Button variant="brand" size="sm" className="gap-2 font-medium text-black" onClick={onShare}>
            <FontAwesomeIcon icon={faArrowUpFromBracket} />
            <span>{t('common.share')}</span>
          </Button>
        )}
      </div>
    </div>
  );
}
