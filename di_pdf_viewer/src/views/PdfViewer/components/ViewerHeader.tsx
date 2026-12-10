import {
  faArrowLeft,
  faArrowUpFromBracket,
  faCloudArrowUp,
  faDownload,
  faEye,
  faRectangleList,
  faSpinner,
  IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import {
  Badge,
  Button,
  SidebarTrigger,
  cn,
  Heading,
  Icon,
  Kbd,
  KbdGroup,
  Separator,
  Text,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@vulh/dsys';
import { ComponentProps } from 'react';

import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import { modifierKeyLabel } from '~/utils/keyboard';

import { SAVE_SHORTCUT_KEY } from './constants';
import { SaveStatus } from './SaveStatus';
import { ViewerHeaderProps } from './types';

/** Text + icon button from `sm` up, icon-only (label kept as aria-label) on phones. */
function HeaderAction({
  icon,
  label,
  compact,
  ...props
}: Omit<ComponentProps<typeof Button>, 'size' | 'children'> & {
  icon: IconDefinition;
  label: string;
  compact: boolean;
}) {
  return (
    <Button size={compact ? 'icon-sm' : 'sm'} aria-label={compact ? label : undefined} {...props}>
      <Icon icon={icon} />
      {!compact && label}
    </Button>
  );
}

/**
 * The viewer's only bar (spec 6.2): Back, file name with the save status or owner under it, Save now, Download,
 * Share, then the account menu.
 */
export function ViewerHeader({
  fileName,
  canEdit,
  canShare,
  saveStatus,
  ownerName,
  onBack,
  onSave,
  onDownload,
  onShare,
  account,
  withSidebar = false,
  reviewOpen,
  onToggleReview,
  reviewButtonRef,
  previewAction,
}: ViewerHeaderProps) {
  const { t } = useTranslation();
  const { sm } = useBreakpoint();
  const compact = !sm;
  const isSaving = saveStatus.state === 'saving';

  return (
    <header className="flex h-14 w-full shrink-0 items-center gap-1 border-b bg-card px-2 sm:gap-2 sm:px-3">
      {withSidebar && <SidebarTrigger className="size-9 shrink-0" label={t('nav.toggleSidebar')} />}
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 rounded-full"
        aria-label={t('viewer.backToDashboard')}
        onClick={onBack}
      >
        <Icon icon={faArrowLeft} />
      </Button>

      <div className="flex min-w-0 flex-1 flex-col justify-center">
        <div className="flex min-w-0 items-center gap-2">
          <Heading level={1} size="sm" className="truncate leading-[22px]" title={fileName}>
            {fileName}
          </Heading>
          {!canEdit && (
            <Badge variant="secondary" className="shrink-0">
              <Icon icon={faEye} />
              {t('viewer.viewOnly')}
            </Badge>
          )}
        </div>
        {canEdit ? (
          <SaveStatus status={saveStatus} onRetry={onSave} />
        ) : (
          ownerName && (
            <Text variant="muted" size="xs" className="truncate">
              {t('viewer.ownedBy', { name: ownerName })}
            </Text>
          )
        )}
      </div>

      <div className="flex shrink-0 items-center gap-1 sm:gap-2">
        {canEdit && sm && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('viewer.saveNow')}
                disabled={isSaving || saveStatus.failure === 'noAccess'}
                onClick={onSave}
              >
                <Icon icon={isSaving ? faSpinner : faCloudArrowUp} className={cn(isSaving && 'animate-spin')} />
              </Button>
            </TooltipTrigger>
            <TooltipContent className="flex items-center gap-2">
              {t('viewer.saveNow')}
              <KbdGroup>
                <Kbd>{modifierKeyLabel()}</Kbd>
                <Kbd>{SAVE_SHORTCUT_KEY}</Kbd>
              </KbdGroup>
            </TooltipContent>
          </Tooltip>
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <HeaderAction
              ref={reviewButtonRef}
              variant={reviewOpen ? 'secondary' : 'ghost'}
              icon={faRectangleList}
              label={t('viewer.review.title')}
              compact={compact}
              aria-pressed={reviewOpen}
              onClick={onToggleReview}
            />
          </TooltipTrigger>
          <TooltipContent className="flex items-center gap-2">
            {t('viewer.review.toggle')}
            <Kbd>C</Kbd>
          </TooltipContent>
        </Tooltip>

        <HeaderAction
          variant="outline"
          icon={faDownload}
          label={t('common.download')}
          compact={compact}
          onClick={onDownload}
        />

        {previewAction}
        {canShare && (
          <HeaderAction
            variant={previewAction ? 'outline' : 'default'}
            icon={faArrowUpFromBracket}
            label={t('common.share')}
            compact={compact}
            onClick={onShare}
          />
        )}

        <Separator orientation="vertical" className="mx-1 h-6!" />
        {account}
      </div>
    </header>
  );
}
