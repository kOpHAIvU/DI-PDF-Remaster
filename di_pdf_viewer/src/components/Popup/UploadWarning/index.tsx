import { Alert, AlertDescription, AlertTitle } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

export function UploadWarning({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <StatusToast>
      <Alert variant="destructive">
        <AlertTitle>{t('popup.cannotUpload')}</AlertTitle>
        <AlertDescription>{text}</AlertDescription>
      </Alert>
    </StatusToast>
  );
}
