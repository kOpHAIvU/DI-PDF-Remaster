import type { EmailFrequency, NotificationType } from '~/services/types';

import type { SettingsSection } from './types';

/** Rows of "What to notify me about", by section (design spec, section 7). */
export const SETTINGS_SECTIONS: SettingsSection[] = [
  {
    titleKey: 'notificationSettings.sections.sharing',
    types: ['file.shared', 'file.access_changed', 'file.access_removed'],
  },
  { titleKey: 'notificationSettings.sections.annotations', types: ['annotation.mention', 'annotation.activity'] },
  { titleKey: 'notificationSettings.sections.files', types: ['file.first_open', 'trash.expiring'] },
  // A section name, not a secret.

  { titleKey: 'notificationSettings.sections.security', types: ['security.sign_in', 'security.password_changed'] },
];

/** Label of each row. */
export const SETTINGS_TYPE_LABEL: Record<NotificationType, string> = {
  'file.shared': 'notificationSettings.types.shared',
  'file.access_changed': 'notificationSettings.types.accessChanged',
  'file.access_removed': 'notificationSettings.types.accessRemoved',
  'annotation.mention': 'notificationSettings.types.mention',
  'annotation.activity': 'notificationSettings.types.activity',
  'file.first_open': 'notificationSettings.types.firstOpen',
  'trash.expiring': 'notificationSettings.types.trashExpiring',
  'security.sign_in': 'notificationSettings.types.signIn',
  // eslint-disable-next-line sonarjs/no-hardcoded-passwords
  'security.password_changed': 'notificationSettings.types.passwordChanged',
};

export const EMAIL_FREQUENCIES: EmailFrequency[] = ['instant', 'daily', 'weekly', 'urgent_only'];

export const EMAIL_FREQUENCY_LABEL: Record<EmailFrequency, string> = {
  instant: 'notificationSettings.frequency.instant',
  daily: 'notificationSettings.frequency.daily',
  weekly: 'notificationSettings.frequency.weekly',
  urgent_only: 'notificationSettings.frequency.urgentOnly',
};

export const EMAIL_FREQUENCY_HINT: Record<EmailFrequency, string> = {
  instant: 'notificationSettings.frequency.instantHint',
  daily: 'notificationSettings.frequency.dailyHint',
  weekly: 'notificationSettings.frequency.weeklyHint',
  urgent_only: 'notificationSettings.frequency.urgentOnlyHint',
};

export const SUMMARY_HOURS = Array.from({ length: 24 }, (_, hour) => hour);
