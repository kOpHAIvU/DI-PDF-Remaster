export const DEFAULT_AVATAR = 'https://i.pinimg.com/736x/5e/e0/82/5ee082781b8c41406a2a50a0f32d6aa6.jpg';

/** Falls back to the default avatar for missing/blank URLs (was copy-pasted in 5 components). */
export const getAvatarUrl = (avatar?: string | null) => (avatar?.trim() ? avatar : DEFAULT_AVATAR);

/** Returns `value` unless it is missing/blank, then `fallback`. */
export const orFallback = (value: string | null | undefined, fallback: string) => (value?.trim() ? value : fallback);
