import { EmailFrequency } from './schemas/notification-preference.schema';
import { isSummaryDue, localTime } from './summary-schedule';

// Monday 2026-12-07, 01:00 UTC = 08:00 in Ho Chi Minh City.
const monday = new Date('2026-12-07T01:00:00Z');
const daily = {
  emailFrequency: EmailFrequency.DAILY,
  summaryHour: 8,
  timeZone: 'Asia/Ho_Chi_Minh',
  lastSummaryAt: null,
};

describe('summary schedule', () => {
  it('reads the local hour and weekday, falling back to UTC', () => {
    expect(localTime(monday, 'Asia/Ho_Chi_Minh')).toEqual({ hour: 8, weekday: 'Mon' });
    expect(localTime(monday, 'Not/AZone')).toEqual({ hour: 1, weekday: 'Mon' });
  });

  it('sends at the chosen local hour', () => {
    expect(isSummaryDue(daily, monday)).toBe(true);
    expect(isSummaryDue({ ...daily, summaryHour: 9 }, monday)).toBe(false);
  });

  it('sends the weekly one on Mondays only', () => {
    const weekly = { ...daily, emailFrequency: EmailFrequency.WEEKLY };
    expect(isSummaryDue(weekly, monday)).toBe(true);
    expect(isSummaryDue(weekly, new Date('2026-12-08T01:00:00Z'))).toBe(false);
  });

  it('does not send twice in the same hour, nor for other frequencies', () => {
    expect(isSummaryDue({ ...daily, lastSummaryAt: new Date('2026-12-07T00:50:00Z') }, monday)).toBe(false);
    expect(isSummaryDue({ ...daily, emailFrequency: EmailFrequency.INSTANT }, monday)).toBe(false);
  });
});
