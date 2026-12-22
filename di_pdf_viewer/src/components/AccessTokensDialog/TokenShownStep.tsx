import { Alert, AlertDescription, Button, DialogFooter } from '@vulh/dsys';
import { useId } from 'react';

import { useTranslation } from '~/hooks/useTranslation';
import { buildMcpClientConfig } from '~/utils/accessTokens';

import { CopyField } from './CopyField';
import { TokenShownStepProps } from './types';

/** Step 3: the secret, shown this once, and a client configuration with it filled in. Only Done leaves. */
export function TokenShownStep({ created, onDone }: TokenShownStepProps) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">
      <Alert variant="warning">
        <AlertDescription>{t('accessTokens.shownWarning')}</AlertDescription>
      </Alert>
      <CopyField
        id={`${id}-token`}
        label={t('accessTokens.token')}
        value={created.token}
        copyLabel={t('accessTokens.copyToken')}
        autoFocus
      />
      <CopyField
        id={`${id}-config`}
        label={t('accessTokens.config')}
        hint={t('accessTokens.configHint')}
        value={buildMcpClientConfig(created.token)}
        copyLabel={t('accessTokens.copyConfig')}
        multiline
      />
      <DialogFooter>
        <Button onClick={onDone}>{t('accessTokens.done')}</Button>
      </DialogFooter>
    </div>
  );
}
