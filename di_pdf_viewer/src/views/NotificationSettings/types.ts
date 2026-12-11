import type { NotificationPreferences, NotificationType } from '~/services/types';

export interface SettingsSection {
  titleKey: string;
  types: NotificationType[];
}

/** The part of the settings this page edits. */
export type SettingsForm = Pick<
  NotificationPreferences,
  'channels' | 'emailFrequency' | 'summaryHour' | 'timeZone' | 'skipEmailWhenOpen'
>;

export interface ChannelRowProps {
  type: NotificationType;
  form: SettingsForm;
  locked: boolean;
  onChange: (type: NotificationType, channel: 'inApp' | 'email', value: boolean) => void;
}
