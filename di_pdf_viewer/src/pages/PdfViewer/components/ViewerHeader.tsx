import {
  faArrowLeft,
  faArrowUpFromBracket,
  faCloud,
  faCloudArrowUp,
  faDownload,
  IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { Button, cn, Heading, Icon } from '@vulh/dsys';
import { ComponentProps } from 'react';

import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';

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

/** Text + icon button on tablets/desktops, icon-only (label kept as aria-label) on phones. */
function HeaderAction({
  icon,
  label,
  compact,
  iconClassName,
  ...props
}: Omit<ComponentProps<typeof Button>, 'size' | 'children'> & {
  icon: IconDefinition;
  label: string;
  compact: boolean;
  iconClassName?: string;
}) {
  return (
    <Button size={compact ? 'icon-sm' : 'sm'} aria-label={compact ? label : undefined} {...props}>
      <Icon icon={icon} className={iconClassName} />
      {!compact && label}
    </Button>
  );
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
  const { isMobile } = useBreakpoint();

  return (
    <div className="flex h-[60px] w-full items-center justify-between gap-2 border-b bg-card px-2 sm:px-4">
      <div className="flex min-w-0 items-center gap-1 sm:gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="shrink-0 rounded-full"
          aria-label={t('common.back')}
          onClick={onBack}
        >
          <Icon icon={faArrowLeft} />
        </Button>
        <Heading level={1} size={isMobile ? 'sm' : 'md'} className="truncate">
          {fileName}
        </Heading>
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {canEdit && (
          <HeaderAction
            variant={isSaving ? 'secondary' : 'outline'}
            icon={isSaving ? faCloudArrowUp : faCloud}
            iconClassName={cn(isSaving && 'animate-bounce')}
            label={t('common.save')}
            compact={isMobile}
            onClick={onSave}
          />
        )}

        <HeaderAction
          variant="outline"
          icon={faDownload}
          label={t('common.download')}
          compact={isMobile}
          onClick={onDownload}
        />

        {canShare && (
          <HeaderAction icon={faArrowUpFromBracket} label={t('common.share')} compact={isMobile} onClick={onShare} />
        )}
      </div>
    </div>
  );
}
