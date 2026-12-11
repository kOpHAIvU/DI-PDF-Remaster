import { Card, EmptyMedia, Heading, Icon, Text } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { FEATURES } from './constants';

/** "What you get with an account" (first-visit design spec 4): six tiles, each ending with where it lives. */
export function FeatureGrid() {
  const { t } = useTranslation();

  return (
    <section aria-labelledby="guest-features-title" className="flex flex-col gap-6">
      <Heading id="guest-features-title" level={2} size="xl" className="scroll-mt-8">
        {t('guestHome.features.title')}
      </Heading>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-4">
        {FEATURES.map(({ key, icon }) => (
          <li key={key} className="flex">
            <Card className="w-full gap-2 px-5 py-5 shadow-none">
              <EmptyMedia variant="icon" className="mb-1">
                <Icon icon={icon} />
              </EmptyMedia>
              <Heading level={3} size="sm" className="font-semibold">
                {t(`guestHome.features.${key}.title`)}
              </Heading>
              <Text variant="muted" className="leading-relaxed">
                {t(`guestHome.features.${key}.body`)}
              </Text>
              <Text size="xs" variant="muted" className="mt-auto pt-1">
                {t(`guestHome.features.${key}.where`)}
              </Text>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
