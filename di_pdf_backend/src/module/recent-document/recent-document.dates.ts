/** Time zone the legacy `RecentDocument.date` strings were written in (`Asia/Ho_Chi_Minh`, UTC+7, no DST). */
const LEGACY_OFFSET_HOURS = 7;

/** The legacy `date` value for a moment, as the old code wrote it (`"HH:mm:ss d/M/yyyy"`). */
export const toLegacyDate = (date: Date) => date.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

/** The fields to `$set` when a user opens a file now. */
export const openedNow = () => {
  const now = new Date();
  return { openedAt: now, date: toLegacyDate(now) };
};

/**
 * Parses a legacy `vi-VN` date string (`"HH:mm:ss d/M/yyyy"`, in Asia/Ho_Chi_Minh) to a `Date`.
 * Returns `null` when the string doesn't have that shape.
 */
export const parseLegacyDate = (value: string | null | undefined): Date | null => {
  const match = /^(\d{1,2}):(\d{2}):(\d{2}) (\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value?.trim() ?? '');
  if (!match) return null;
  const [hh, mm, ss, dd, MM, yyyy] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(yyyy, MM - 1, dd, hh - LEGACY_OFFSET_HOURS, mm, ss));
  return Number.isNaN(date.getTime()) ? null : date;
};
