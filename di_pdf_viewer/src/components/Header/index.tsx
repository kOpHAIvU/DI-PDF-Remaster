import { faGlobe } from '@fortawesome/free-solid-svg-icons';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Heading,
  Icon,
  SidebarTrigger,
  Text,
} from '@vulh/dsys';
import Image from 'next/image';

import logo from '~/assets/svg/di-pdf-logo-v2.svg';
import { AccountMenu } from '~/components/AccountMenu';
import { GlobalSearch } from '~/components/GlobalSearch';
import { NotificationBell } from '~/components/NotificationBell';
import { LANGUAGE_OPTIONS, LANGUAGES } from '~/constants/language';
import { THEME_OPTIONS, THEMES } from '~/constants/theme';
import { useAuth } from '~/contexts/AuthContext';
import { useTheme } from '~/contexts/ThemeContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import { changeLanguage } from '~/localization';

import { HeaderProps } from './types';

function LanguageMenu() {
  const { t, i18n } = useTranslation();
  const { sm } = useBreakpoint();
  const current = LANGUAGE_OPTIONS.find((option) => option.code === i18n.language) ?? LANGUAGE_OPTIONS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size={sm ? 'sm' : 'icon-sm'} aria-label={t('common.language')}>
          <Icon icon={faGlobe} />
          {sm && current.label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={current.code} onValueChange={(code) => void changeLanguage(code as LANGUAGES)}>
          {LANGUAGE_OPTIONS.map(({ code, label }) => (
            <DropdownMenuRadioItem key={code} value={code}>
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeMenu() {
  const { t } = useTranslation();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const triggerIcon = THEME_OPTIONS.find((option) => option.value === resolvedTheme)?.icon ?? THEME_OPTIONS[0].icon;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={t('theme.label')}>
          <Icon icon={triggerIcon} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={theme} onValueChange={(value) => setTheme(value as THEMES)}>
          {THEME_OPTIONS.map(({ value, icon, labelKey }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon icon={icon} />
              {t(labelKey)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** `withLibrary`: inside the signed-in Dashboard shell, with the sidebar toggle (phones) and the search box. */
function Header({ withLibrary = false }: HeaderProps) {
  const { t } = useTranslation();
  const { isAuthenticated, profile } = useAuth();
  const { goHome, goSignIn, goSignUp } = useAppNavigate();

  return (
    <header className="fixed top-0 z-20 flex h-[60px] w-full items-center gap-2 border-b bg-card px-2 sm:px-4">
      {withLibrary && <SidebarTrigger className="size-9" label={t('nav.toggleSidebar')} />}
      <Button variant="ghost" className="h-auto gap-2 px-2 py-1" onClick={() => goHome()}>
        <Image className="size-9" src={logo} alt={t('app.brand')} priority />
        <Heading level={1} size="md" asChild>
          <span className="hidden sm:inline">{t('app.brand')}</span>
        </Heading>
      </Button>

      {withLibrary && (
        <div className="flex min-w-0 flex-1 justify-end md:justify-center md:px-4">
          <GlobalSearch />
        </div>
      )}

      <div className={withLibrary ? 'flex items-center gap-1 sm:gap-2' : 'ml-auto flex items-center gap-1 sm:gap-2'}>
        {/* Signed-in users find theme and language in the account menu. */}
        {!isAuthenticated && (
          <>
            <ThemeMenu />
            <LanguageMenu />
          </>
        )}

        {isAuthenticated ? (
          <div className="flex items-center gap-1 sm:gap-2">
            <NotificationBell />
            <Text weight="medium" className="hidden max-w-[200px] truncate sm:block">
              {t('header.greeting', { name: profile?.fullName ?? '' })}
            </Text>

            <AccountMenu />
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => goSignIn()}>
              {t('common.signIn')}
            </Button>
            <Button size="sm" onClick={() => goSignUp()}>
              {t('common.signUp')}
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}

export default Header;
