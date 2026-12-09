import { faCircleCheck, faSpinner, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { Button, cn, Icon } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { SaveStatusProps } from './types';

/** The header's save status line for Owner / Edit (spec 9.1). Quiet while things work; red with Retry when not. */
export function SaveStatus({ status, onRetry, className }: SaveStatusProps) {
  const { t } = useTranslation();
  const base = cn('flex min-w-0 items-center gap-1.5 text-xs', className);

  if (status.state === 'failed') {
    const message = status.failure === 'noAccess' ? t('viewer.saveStatus.noAccess') : t('viewer.saveStatus.failed');
    return (
      <p role="alert" className={cn(base, 'text-destructive')}>
        <Icon icon={faTriangleExclamation} className="size-3 shrink-0" />
        <span className="truncate" title={status.failure === 'tooLarge' ? t('viewer.saveStatus.tooLarge') : undefined}>
          {message}
          {status.failure === 'tooLarge' && (
            <span className="hidden md:inline"> · {t('viewer.saveStatus.tooLarge')}</span>
          )}
        </span>
        {status.failure !== 'noAccess' && (
          <Button variant="link" size="sm" className="h-auto shrink-0 p-0 text-xs text-destructive" onClick={onRetry}>
            {t('viewer.saveStatus.retry')}
          </Button>
        )}
      </p>
    );
  }

  return (
    <p role="status" className={cn(base, 'text-muted-foreground')}>
      {status.state === 'saved' && <Icon icon={faCircleCheck} className="size-3 shrink-0" />}
      {status.state === 'saving' && <Icon icon={faSpinner} className="size-3 shrink-0 animate-spin" />}
      <span className="truncate">{t(`viewer.saveStatus.${status.state}`)}</span>
    </p>
  );
}
