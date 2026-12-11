'use client';

import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertTitle,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  Heading,
  Icon,
  Label,
  NativeSelect,
  NativeSelectOption,
  RadioGroup,
  RadioGroupItem,
  Separator,
  Skeleton,
  Text,
  toast,
} from '@vulh/dsys';
import { useRouter } from 'next/navigation';
import { Fragment, useCallback, useEffect, useId, useMemo, useState } from 'react';

import { ROUTES } from '~/constants/routes';
import { useAuth } from '~/contexts/AuthContext';
import { useTranslation } from '~/hooks/useTranslation';
import { notificationService } from '~/services/notificationService';
import type { EmailFrequency, NotificationPreferences, NotificationType } from '~/services/types';
import { formatHour, timeZoneOptions } from '~/utils/timeZones';

import { ChannelRow } from './ChannelRow';
import {
  EMAIL_FREQUENCIES,
  EMAIL_FREQUENCY_HINT,
  EMAIL_FREQUENCY_LABEL,
  SETTINGS_SECTIONS,
  SUMMARY_HOURS,
} from './constants';
import type { SettingsForm } from './types';

const toForm = ({ channels, emailFrequency, summaryHour, timeZone, skipEmailWhenOpen }: NotificationPreferences) => ({
  channels,
  emailFrequency,
  summaryHour,
  timeZone,
  skipEmailWhenOpen,
});

/**
 * Notification settings (`/settings/notifications`, design spec section 7): In app and Email switches per event type,
 * how often emails come, when the summary is sent, and whether to skip emails about a file that is open. Nothing is
 * saved until Save changes; leaving with changes asks first.
 */
export function NotificationSettingsView() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { profile } = useAuth();
  const hourId = useId();
  const zoneId = useId();
  const skipId = useId();
  const [saved, setSaved] = useState<NotificationPreferences | null>(null);
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [saving, setSaving] = useState(false);
  const [leaveTo, setLeaveTo] = useState<string | null>(null);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const preferences = await notificationService.preferences();
      setSaved(preferences);
      setForm(toForm(preferences));
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const dirty = useMemo(
    () => !!saved && !!form && JSON.stringify(toForm(saved)) !== JSON.stringify(form),
    [saved, form],
  );

  // Closing or reloading the tab with changes asks the browser's own question.
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const zones = useMemo(() => (form ? timeZoneOptions(form.timeZone) : []), [form]);
  const locked = useMemo(() => new Set(saved?.locked ?? []), [saved]);
  const summaryOn = form?.emailFrequency === 'daily' || form?.emailFrequency === 'weekly';

  const setChannel = (type: NotificationType, channel: 'inApp' | 'email', value: boolean) =>
    setForm((current) =>
      current
        ? { ...current, channels: { ...current.channels, [type]: { ...current.channels[type], [channel]: value } } }
        : current,
    );

  const save = async () => {
    if (!form) return;
    setSaving(true);
    try {
      const next = await notificationService.updatePreferences(form);
      setSaved(next);
      setForm(toForm(next));
      toast.success(t('notificationSettings.saved'));
    } catch {
      toast.error(t('notificationSettings.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const leave = (href: string) => {
    if (dirty) setLeaveTo(href);
    else router.push(href);
  };

  return (
    <div className="m-3 max-w-3xl sm:m-6">
      <Button variant="ghost" size="sm" className="-ml-2 mb-2" onClick={() => leave(ROUTES.NOTIFICATIONS)}>
        <Icon icon={faArrowLeft} />
        {t('notifications.title')}
      </Button>
      <Heading level={1} size="xl">
        {t('notificationSettings.title')}
      </Heading>
      <Text variant="muted" className="mt-1 mb-4 sm:mb-6">
        {t('notificationSettings.description')}
      </Text>

      {status === 'loading' && (
        <div className="flex flex-col gap-3" aria-busy>
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
      )}

      {status === 'error' && (
        <Alert variant="destructive">
          <AlertTitle>{t('notificationSettings.loadFailed')}</AlertTitle>
          <AlertDescription>
            <Button variant="outline" size="sm" className="mt-2" onClick={() => void load()}>
              {t('notifications.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {status === 'ready' && form && (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Card>
            <CardHeader>
              <CardTitle>{t('notificationSettings.whatTitle')}</CardTitle>
              <CardDescription>{t('notificationSettings.whatDescription')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-[1fr_4.5rem_4.5rem] gap-x-2 pb-1" aria-hidden>
                <span />
                <Text size="xs" variant="muted" className="text-right">
                  {t('notificationSettings.inApp')}
                </Text>
                <Text size="xs" variant="muted" className="text-right">
                  {t('notificationSettings.email')}
                </Text>
              </div>
              {SETTINGS_SECTIONS.map((section, index) => (
                <Fragment key={section.titleKey}>
                  {index > 0 && <Separator className="my-2" />}
                  <section aria-label={t(section.titleKey)}>
                    <Heading level={3} size="xs" className="pt-2 text-muted-foreground">
                      {t(section.titleKey)}
                    </Heading>
                    {section.types.map((type) => (
                      <ChannelRow key={type} type={type} form={form} locked={locked.has(type)} onChange={setChannel} />
                    ))}
                  </section>
                </Fragment>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('notificationSettings.deliveryTitle')}</CardTitle>
              {profile?.gmail && (
                <CardDescription>{t('notificationSettings.emailsGoTo', { email: profile.gmail })}</CardDescription>
              )}
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              <RadioGroup
                value={form.emailFrequency}
                onValueChange={(value) => setForm({ ...form, emailFrequency: value as EmailFrequency })}
                aria-label={t('notificationSettings.frequencyLabel')}
              >
                {EMAIL_FREQUENCIES.map((frequency) => (
                  <div key={frequency} className="flex items-start gap-3">
                    <RadioGroupItem value={frequency} id={`${hourId}-${frequency}`} className="mt-0.5" />
                    <Label htmlFor={`${hourId}-${frequency}`} className="flex flex-col items-start gap-0.5">
                      <span>{t(EMAIL_FREQUENCY_LABEL[frequency])}</span>
                      <Text asChild size="xs" variant="muted">
                        <span className="font-normal">{t(EMAIL_FREQUENCY_HINT[frequency])}</span>
                      </Text>
                    </Label>
                  </div>
                ))}
              </RadioGroup>

              {summaryOn && (
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={hourId}>{t('notificationSettings.summaryAt')}</Label>
                    <NativeSelect
                      id={hourId}
                      value={String(form.summaryHour)}
                      onChange={(event) => setForm({ ...form, summaryHour: Number(event.target.value) })}
                    >
                      {SUMMARY_HOURS.map((hour) => (
                        <NativeSelectOption key={hour} value={String(hour)}>
                          {formatHour(hour, i18n.language)}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <Label htmlFor={zoneId}>{t('notificationSettings.timeZone')}</Label>
                    <NativeSelect
                      id={zoneId}
                      value={form.timeZone}
                      className="max-w-[260px]"
                      onChange={(event) => setForm({ ...form, timeZone: event.target.value })}
                    >
                      {zones.map((zone) => (
                        <NativeSelectOption key={zone} value={zone}>
                          {zone.replaceAll('_', ' ')}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3">
                <Checkbox
                  id={skipId}
                  checked={form.skipEmailWhenOpen}
                  onCheckedChange={(value) => setForm({ ...form, skipEmailWhenOpen: value === true })}
                  className="mt-0.5"
                />
                <Label htmlFor={skipId} className="font-normal">
                  {t('notificationSettings.skipWhenOpen')}
                </Label>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!dirty || saving}
              onClick={() => saved && setForm(toForm(saved))}
            >
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={!dirty || saving}>
              {t('notificationSettings.save')}
            </Button>
          </div>
        </form>
      )}

      <AlertDialog open={!!leaveTo} onOpenChange={(open) => !open && setLeaveTo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('notificationSettings.leaveTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('notificationSettings.leaveDescription')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('notificationSettings.keepEditing')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (leaveTo) router.push(leaveTo);
                setLeaveTo(null);
              }}
            >
              {t('notificationSettings.discard')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
