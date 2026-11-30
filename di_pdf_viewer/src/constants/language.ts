export enum LANGUAGES {
  EN = 'en',
  VI = 'vi',
}

export const LANGUAGE_OPTIONS = [
  { code: LANGUAGES.EN, label: 'EN' },
  { code: LANGUAGES.VI, label: 'VI' },
] as const;

export const DEFAULT_LANGUAGE = LANGUAGES.EN;

export const LANGUAGE_STORAGE_KEY = 'app_language';
