import { faArrowDown } from '@fortawesome/free-solid-svg-icons';
import { Button, Heading, Icon, Text } from '@vulh/dsys';

import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

import { GUEST_SECTION } from './constants';
import { FeatureGrid } from './FeatureGrid';
import { GuestDemo } from './GuestDemo';
import { GuestFooter } from './GuestFooter';
import { SearchShowcase } from './SearchShowcase';
import { SharedLinkField } from './SharedLinkField';

/**
 * What signed-out visitors see at `/` and on the library routes (first-visit plan R1, design spec 4): what the app does,
 * a demo to try, a way to open a shared link, the search, the features and where they live, and a footer. The hero
 * fills the first screen under the 60 px header. One primary action: Create a free account.
 */
export function GuestHome() {
  const { t } = useTranslation();
  const { goSignIn, goSignUp } = useAppNavigate();

  return (
    <div className="flex min-h-full flex-col">
      <section aria-labelledby={GUEST_SECTION.hero} className="scroll-mt-4 border-b bg-card">
        <div className="mx-auto flex min-h-[calc(100dvh-60px)] max-w-6xl flex-col px-4 sm:px-6">
          <div className="flex flex-1 flex-wrap items-center gap-12 py-12">
            <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
              <Heading
                id={GUEST_SECTION.hero}
                level={1}
                className="text-4xl leading-tight font-semibold text-balance lg:text-5xl"
              >
                {t('guestHome.title')}
              </Heading>
              <Text size="lg" variant="muted" className="max-w-prose leading-relaxed">
                {t('guestHome.lead')}
              </Text>
              <div className="flex flex-wrap gap-3 pt-1">
                <Button size="lg" className="h-11 px-5 text-base" onClick={() => goSignUp()}>
                  {t('guestHome.createAccount')}
                </Button>
                <Button size="lg" variant="outline" className="h-11 px-5 text-base" onClick={() => goSignIn()}>
                  {t('common.signIn')}
                </Button>
              </div>
              <Text variant="muted">{t('guestHome.limits')}</Text>
            </div>
            {/* The sample page is 416 px wide; below `sm` there's no room, and the copy says the same. */}
            <div className="hidden min-w-0 flex-[1_1_480px] sm:block">
              <GuestDemo />
            </div>
          </div>
          <a
            href={`#${GUEST_SECTION.sharedLink}`}
            className="mx-auto mb-6 flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            {t('guestHome.explore')}
            <Icon icon={faArrowDown} className="motion-safe:animate-bounce" />
          </a>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-20 px-4 py-16 sm:px-6">
        <SharedLinkField />
        <SearchShowcase />
        <FeatureGrid />

        <section
          aria-labelledby="guest-cta-title"
          className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-primary px-6 py-10 text-primary-foreground sm:px-10"
        >
          <div className="flex flex-col gap-1.5">
            <Heading id="guest-cta-title" level={2} size="lg" className="font-semibold text-inherit">
              {t('guestHome.cta.title')}
            </Heading>
            <Text className="text-primary-foreground/85">{t('guestHome.cta.body')}</Text>
          </div>
          <Button size="lg" variant="secondary" className="h-11 px-5 text-base" onClick={() => goSignUp()}>
            {t('guestHome.createAccount')}
          </Button>
        </section>
      </div>

      <GuestFooter />
    </div>
  );
}
