import { useEffect, useState } from 'react';

import { useTranslation } from '~/hooks/useTranslation';

import { StatusToast } from '../StatusToast';

const MAX_DOTS = 5;
const DOT_INTERVAL_MS = 500;

export function OnSave() {
  const { t } = useTranslation();
  const [dots, setDots] = useState('');

  useEffect(() => {
    const interval = setInterval(
      () => setDots((prev) => (prev.length >= MAX_DOTS ? '.' : `${prev}.`)),
      DOT_INTERVAL_MS,
    );
    return () => clearInterval(interval);
  }, []);

  return <StatusToast variant="saving" title={`${t('popup.saving')}${dots}`} />;
}
