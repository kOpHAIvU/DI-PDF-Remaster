export enum LANGUAGES {
  EN = 'en',
  VI = 'vi',
}

/** `label` is the short code for compact switchers; `nativeLabel` is each language's own name, for menus. */
export const LANGUAGE_OPTIONS = [
  { code: LANGUAGES.EN, label: 'EN', nativeLabel: 'English' },
  { code: LANGUAGES.VI, label: 'VI', nativeLabel: 'Tiếng Việt' },
] as const;

export const DEFAULT_LANGUAGE = LANGUAGES.EN;

export const LANGUAGE_STORAGE_KEY = 'app_language';
