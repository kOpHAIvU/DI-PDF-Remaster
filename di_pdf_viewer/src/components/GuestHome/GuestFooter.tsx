import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import { Button, cn, Heading, Icon, Separator, Text } from '@vulh/dsys';
import Image from 'next/image';

import logo from '~/assets/svg/di-pdf-logo-v2.svg';
import { LANGUAGE_OPTIONS, LANGUAGES } from '~/constants/language';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { changeLanguage } from '~/localization';

import { FOOTER_COLUMNS, FOOTER_LINK_CLASS } from './constants';

/**
 * The guest home's footer: what DI-PDF is, links to the page's sections and to sign up or in, and the language in
 * each language's own name. Signed-in pages have the sidebar instead.
 */
export function GuestFooter() {
  const { t, i18n } = useTranslation();
  const { goSignIn, goSignUp } = useAppNavigate();
  const actions = { signUp: () => goSignUp(), signIn: () => goSignIn() };

  return (
    <footer className="border-t bg-card">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="flex max-w-xs flex-col gap-3">
          <span className="flex items-center gap-2">
            <Image className="size-8" src={logo} alt="" />
            <Heading level={2} size="md" className="font-semibold">
              {t('app.brand')}
            </Heading>
          </span>
          <Text variant="muted" className="leading-relaxed">
            {t('guestHome.footer.tagline')}
          </Text>
        </div>

        {FOOTER_COLUMNS.map((column) => (
          <nav key={column.key} aria-labelledby={`guest-footer-${column.key}`} className="flex flex-col gap-3">
            <Heading id={`guest-footer-${column.key}`} level={2} size="sm" className="font-semibold">
              {t(`guestHome.footer.${column.key}`)}
            </Heading>
            <ul className="flex flex-col gap-2.5">
              {column.links.map((link) => (
                <li key={link.key}>
                  {'url' in link && (
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(FOOTER_LINK_CLASS, 'inline-flex items-center gap-2')}
                    >
                      <Icon icon={link.icon} className="w-4" />
                      {t(`guestHome.footer.links.${link.key}`)}
                      <Icon icon={faArrowUpRightFromSquare} className="size-2.5 opacity-60" />
                      <span className="sr-only">{t('guestHome.footer.newTab')}</span>
                    </a>
                  )}
                  {'href' in link && (
                    <a href={link.href} className={FOOTER_LINK_CLASS}>
                      {t(`guestHome.footer.links.${link.key}`)}
                    </a>
                  )}
                  {'action' in link && (
                    <button type="button" className={FOOTER_LINK_CLASS} onClick={actions[link.action]}>
                      {t(`guestHome.footer.links.${link.key}`)}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <Separator />
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <Text size="sm" variant="muted">
          {t('guestHome.footer.copyright', { year: new Date().getFullYear() })}
          {' · '}
          {t('guestHome.footer.builtWith')}
        </Text>
        <div role="group" aria-label={t('common.language')} className="flex items-center gap-1">
          {LANGUAGE_OPTIONS.map(({ code, nativeLabel }) => {
            const active = i18n.language === code;
            return (
              <Button
                key={code}
                variant="ghost"
                size="sm"
                lang={code}
                aria-pressed={active}
                className={cn(active ? 'text-foreground' : 'text-muted-foreground')}
                onClick={() => void changeLanguage(code as LANGUAGES)}
              >
                {nativeLabel}
              </Button>
            );
          })}
        </div>
      </div>
    </footer>
  );
}
