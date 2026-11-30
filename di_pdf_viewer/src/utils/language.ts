import { DEFAULT_LANGUAGE, LANGUAGE_STORAGE_KEY, LANGUAGES } from '~/constants/language';

export const isSupportedLanguage = (language: string | null | undefined): language is LANGUAGES =>
  Object.values(LANGUAGES).includes(language as LANGUAGES);

const getLanguageFromBrowser = (): string => (window.navigator.language || DEFAULT_LANGUAGE).slice(0, 2);

const readStoredLanguage = (): string | null => {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    return null;
  }
};

/** Stored choice → browser language → English. */
export const getLanguage = (): LANGUAGES => {
  const stored = readStoredLanguage();
  if (isSupportedLanguage(stored)) return stored;

  const browser = getLanguageFromBrowser();
  return isSupportedLanguage(browser) ? browser : DEFAULT_LANGUAGE;
};

export const setStoredLanguage = (language: LANGUAGES): void => {
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Storage can be unavailable (private mode); the in-memory language still switches.
  }
};
