import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import { LANGUAGES } from '~/constants/language';
import { getLanguage, setStoredLanguage } from '~/utils/language';

import { loadTranslation } from './loadTranslation';

const ensureLanguageLoaded = async (language: LANGUAGES) => {
  if (i18n.hasResourceBundle(language, 'translation')) return;

  try {
    i18n.addResourceBundle(language, 'translation', await loadTranslation(language));
  } catch (error) {
    console.error(error);
  }
};

let initPromise: Promise<typeof i18n> | null = null;

/** Loads translations before the app renders (see `src/app/providers.tsx`). Safe to call more than once. */
export function initI18n() {
  initPromise ??= initI18nOnce();
  return initPromise;
}

async function initI18nOnce() {
  const language = getLanguage();

  await i18n.use(initReactI18next).init({
    lng: language,
    fallbackLng: LANGUAGES.EN,
    interpolation: { escapeValue: false },
    resources: {},
  });

  await ensureLanguageLoaded(language);
  if (language !== LANGUAGES.EN) await ensureLanguageLoaded(LANGUAGES.EN); // fallback strings

  await i18n.changeLanguage(language);
  return i18n;
}

/** Switches language at runtime and remembers the choice. */
export async function changeLanguage(language: LANGUAGES) {
  await ensureLanguageLoaded(language);
  setStoredLanguage(language);
  await i18n.changeLanguage(language);
}

export default i18n;
