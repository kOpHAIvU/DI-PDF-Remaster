const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Up to 3 days the time is relative ("3 days ago", as in the wireframe); after that, a date. */
const RELATIVE_LIMIT_DAYS = 4;

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/**
 * "just now" / "5 minutes ago" / "2 hours ago" / "yesterday" / "3 days ago", then a short date ("Nov 28", or with
 * the year when it isn't this year), in the given language.
 */
export function formatRelative(value: Date | string, lang?: string, now: Date = new Date()): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  const diff = now.getTime() - date.getTime();
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });

  if (diff < MINUTE) return rtf.format(0, 'second');
  if (diff < HOUR) return rtf.format(-Math.floor(diff / MINUTE), 'minute');

  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY);
  if (days === 0) return rtf.format(-Math.floor(diff / HOUR), 'hour');
  if (days < RELATIVE_LIMIT_DAYS) return rtf.format(-days, 'day');

  const sameYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(lang, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(date);
}

/** Exact date and time, for the `title` of a relative time. */
export const formatDateTime = (value: Date | string, lang?: string) =>
  new Intl.DateTimeFormat(lang, { dateStyle: 'medium', timeStyle: 'short' }).format(
    typeof value === 'string' ? new Date(value) : value,
  );
