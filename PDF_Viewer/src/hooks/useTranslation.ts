import { useTranslation as useI18nTranslation } from 'react-i18next';

/**
 * App-wide translation hook. All copy lives in `public/i18n/translation-{en,vi}.json`
 * under a single `translation` namespace, addressed with dotted keys (e.g. `dashboard.total`).
 */
export const useTranslation = () => useI18nTranslation('translation');
