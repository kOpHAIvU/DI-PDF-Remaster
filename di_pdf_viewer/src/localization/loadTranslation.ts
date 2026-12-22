import { LANGUAGES } from '~/constants/language';

export type TranslationTree = Record<string, unknown>;

export async function loadTranslation(language: LANGUAGES): Promise<TranslationTree> {
  const response = await fetch(`/i18n/translation-${language}.json`);
  if (!response.ok) {
    throw new Error(`Failed to load translation-${language}.json`);
  }

  return (await response.json()) as TranslationTree;
}
