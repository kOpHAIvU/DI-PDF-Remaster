/** The photo URL, or `undefined` for missing/blank values so `Avatar` shows its initials fallback. */
export const getAvatarUrl = (avatar?: string | null) => (avatar?.trim() ? avatar : undefined);

/**
 * Up to two letters for an avatar with no photo: the first letter of the first and last words ("Vu Le" → "VL"),
 * or one letter for a single word ("Vu" → "V"). Empty for a missing/blank name, so the fallback shows its icon.
 */
export const getInitials = (name?: string | null) => {
  const words = name?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (words.length === 0) return '';
  const firstLetter = (word: string) => Array.from(word)[0]?.toLocaleUpperCase() ?? '';
  return words.length === 1 ? firstLetter(words[0]) : firstLetter(words[0]) + firstLetter(words[words.length - 1]);
};

/** Returns `value` unless it is missing/blank, then `fallback`. */
export const orFallback = (value: string | null | undefined, fallback: string) => (value?.trim() ? value : fallback);
