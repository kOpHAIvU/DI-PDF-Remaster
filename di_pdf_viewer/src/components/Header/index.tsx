import { faGlobe, faKey, faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Heading,
  Icon,
  Text,
} from '@vulh/dsys';
import Image from 'next/image';
import { useState } from 'react';

import logo from '~/assets/svg/di-pdf-logo-v2.svg';
import { ChangePasswordDialog } from '~/components/ChangePasswordDialog';
import { LANGUAGE_OPTIONS, LANGUAGES } from '~/constants/language';
import { THEME_OPTIONS, THEMES } from '~/constants/theme';
import { useAuth } from '~/contexts/AuthContext';
import { useTheme } from '~/contexts/ThemeContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useBreakpoint } from '~/hooks/useBreakpoint';
import { useTranslation } from '~/hooks/useTranslation';
import { changeLanguage } from '~/localization';
import { getAvatarUrl } from '~/utils/user';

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

function Header() {
  const { t } = useTranslation();
  const { isAuthenticated, profile, logout } = useAuth();
  const { goHome, goSignIn, goSignUp } = useAppNavigate();
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  // Google accounts have no password to change.
  const canChangePassword = !!profile && profile.accountType !== 'GMAIL';

  const handleLogout = () => {
    logout();
    goHome();
  };

  return (
    <header className="fixed top-0 z-10 flex h-[60px] w-full items-center gap-2 border-b bg-card px-2 sm:px-4">
      <Button variant="ghost" className="h-auto gap-2 px-2 py-1" onClick={() => goHome()}>
        <Image className="size-9" src={logo} alt={t('app.brand')} priority />
        <Heading level={1} size="md" asChild>
          <span className="hidden sm:inline">{t('app.brand')}</span>
        </Heading>
      </Button>

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <ThemeMenu />
        <LanguageMenu />

        {isAuthenticated ? (
          <div className="flex items-center gap-2">
            <Text weight="medium" className="hidden max-w-[200px] truncate sm:block">
              {t('header.greeting', { name: profile?.fullName ?? '' })}
            </Text>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full" aria-label={profile?.fullName}>
                  <Avatar className="size-9">
                    <AvatarImage src={getAvatarUrl(profile?.avatar)} alt="" />
                    <AvatarFallback />
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[180px]">
                <DropdownMenuLabel className="flex flex-col">
                  <span className="truncate">{profile?.fullName}</span>
                  {profile?.gmail && (
                    <Text variant="muted" size="xs" className="max-w-[200px] truncate">
                      {profile.gmail}
                    </Text>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {canChangePassword && (
                  <DropdownMenuItem onSelect={() => setIsChangingPassword(true)}>
                    <Icon icon={faKey} />
                    {t('changePassword.menu')}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem variant="destructive" onClick={handleLogout}>
                  <Icon icon={faRightFromBracket} />
                  {t('common.logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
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

      <ChangePasswordDialog open={isChangingPassword} onClose={() => setIsChangingPassword(false)} />
    </header>
  );
}

export default Header;
