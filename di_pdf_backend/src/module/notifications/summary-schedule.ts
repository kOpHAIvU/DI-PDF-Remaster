import { SUMMARY_MIN_GAP_MS, WEEKLY_SUMMARY_DAY } from './notifications.constants';
import { EmailFrequency, NotificationPreference } from './schemas/notification-preference.schema';

/** The hour (0–23) and short weekday ("Mon") at `now` in a time zone; UTC when the zone is unknown. */
export function localTime(now: Date, timeZone: string): { hour: number; weekday: string } {
  const read = (zone: string) => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hour: 'numeric',
      hourCycle: 'h23',
      weekday: 'short',
    }).formatToParts(now);
    return {
      hour: Number(parts.find((part) => part.type === 'hour')?.value ?? 0) % 24,
      weekday: parts.find((part) => part.type === 'weekday')?.value ?? '',
    };
  };
  try {
    return read(timeZone);
  } catch {
    return read('UTC');
  }
}

/** Whether this person's daily or weekly summary is due now (their chosen hour, Mondays for weekly). */
export function isSummaryDue(
  preference: Pick<NotificationPreference, 'emailFrequency' | 'summaryHour' | 'timeZone' | 'lastSummaryAt'>,
  now: Date,
): boolean {
  const { emailFrequency, summaryHour, timeZone, lastSummaryAt } = preference;
  if (emailFrequency !== EmailFrequency.DAILY && emailFrequency !== EmailFrequency.WEEKLY) return false;
  if (lastSummaryAt && now.getTime() - new Date(lastSummaryAt).getTime() < SUMMARY_MIN_GAP_MS) return false;
  const local = localTime(now, timeZone);
  if (local.hour !== summaryHour) return false;
  return emailFrequency === EmailFrequency.DAILY || local.weekday === WEEKLY_SUMMARY_DAY;
}
