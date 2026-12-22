import { faBell, faCode, faHouse, faKey, faKeyboard, faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
  Icon,
  Kbd,
  Text,
} from '@vulh/dsys';
import Link from 'next/link';
import { Suspense, useCallback, useState } from 'react';

import { AccessTokensDialog } from '~/components/AccessTokensDialog';
import { ChangePasswordDialog } from '~/components/ChangePasswordDialog';
import { LANGUAGE_OPTIONS, LANGUAGES } from '~/constants/language';
import { ROUTES } from '~/constants/routes';
import { useAuth } from '~/contexts/AuthContext';
import { useTheme } from '~/contexts/ThemeContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { changeLanguage } from '~/localization';
import { getAvatarUrl } from '~/utils/user';

import { AccountParamWatcher } from './AccountParamWatcher';
import { ACCOUNT_THEME_OPTIONS, SHORTCUTS_KEY_LABEL } from './constants';
import { AccountMenuProps } from './types';

/**
 * The avatar button and its menu, shared by the app header and the viewer header: account, dashboard, keyboard
 * shortcuts, theme, language, settings (notifications, access tokens, change password) and log out. `?account=password`
 * opens the change-password dialog (security notifications link there). Theme and language choices keep the menu open so
 * the change can be seen.
 */
export function AccountMenu({ onShowShortcuts, onBeforeLogout }: AccountMenuProps) {
  const { t, i18n } = useTranslation();
  const { profile, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { goHome } = useAppNavigate();
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isManagingTokens, setIsManagingTokens] = useState(false);
  // Google accounts have no password to change.
  const canChangePassword = !!profile && profile.accountType !== 'GMAIL';
  const language = LANGUAGE_OPTIONS.find((option) => option.code === i18n.language)?.code ?? LANGUAGE_OPTIONS[0].code;
  const avatarUrl = getAvatarUrl(profile?.avatar);
  const openChangePassword = useCallback(() => {
    if (canChangePassword) setIsChangingPassword(true);
  }, [canChangePassword]);

  const handleLogout = async () => {
    try {
      await onBeforeLogout?.();
    } finally {
      logout();
      goHome();
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="shrink-0 rounded-full" aria-label={t('account.menu')}>
            <Avatar className="size-8">
              <AvatarImage src={avatarUrl} alt="" />
              <AvatarFallback />
            </Avatar>
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" className="w-[280px]">
          <DropdownMenuLabel className="flex items-center gap-3 py-2 font-normal">
            <Avatar className="size-9">
              <AvatarImage src={avatarUrl} alt="" />
              <AvatarFallback />
            </Avatar>
            <span className="flex min-w-0 flex-col">
              <Text weight="medium" className="truncate">
                {profile?.fullName}
              </Text>
              {profile?.gmail && (
                <Text variant="muted" size="xs" className="truncate">
                  {profile.gmail}
                </Text>
              )}
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />

          <DropdownMenuItem onSelect={() => goHome()}>
            <Icon icon={faHouse} />
            {t('account.dashboard')}
          </DropdownMenuItem>
          {onShowShortcuts && (
            <DropdownMenuItem onSelect={onShowShortcuts}>
              <Icon icon={faKeyboard} />
              {t('account.shortcuts')}
              <DropdownMenuShortcut>
                <Kbd>{SHORTCUTS_KEY_LABEL}</Kbd>
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />

          <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
            {t('account.theme')}
          </DropdownMenuLabel>
          {/* Menu items (not a ToggleGroup) so arrow keys reach them; preventDefault keeps the menu open. */}
          <DropdownMenuGroup
            role="radiogroup"
            aria-label={t('account.theme')}
            className="mx-1 mb-1 grid grid-cols-3 gap-0.5 rounded-md border p-0.5"
          >
            {ACCOUNT_THEME_OPTIONS.map(({ value, icon, labelKey }) => (
              <DropdownMenuItem
                key={value}
                role="menuitemradio"
                aria-checked={theme === value}
                className={cn(
                  'justify-center gap-1.5 px-1 py-1 text-xs',
                  theme === value && 'bg-accent font-medium text-accent-foreground',
                )}
                onSelect={(event) => {
                  event.preventDefault();
                  setTheme(value);
                }}
              >
                <Icon icon={icon} />
                {t(labelKey)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>

          <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
            {t('account.language')}
          </DropdownMenuLabel>
          <DropdownMenuRadioGroup value={language} onValueChange={(code) => void changeLanguage(code as LANGUAGES)}>
            {LANGUAGE_OPTIONS.map(({ code, nativeLabel }) => (
              <DropdownMenuRadioItem key={code} value={code} lang={code} onSelect={(event) => event.preventDefault()}>
                {nativeLabel}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />

          <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
            {t('account.settings')}
          </DropdownMenuLabel>
          <DropdownMenuItem asChild>
            <Link href={ROUTES.NOTIFICATION_SETTINGS}>
              <Icon icon={faBell} />
              {t('notificationSettings.menu')}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setIsManagingTokens(true)}>
            <Icon icon={faCode} />
            {t('accessTokens.menu')}
          </DropdownMenuItem>
          {canChangePassword && (
            <DropdownMenuItem onSelect={() => setIsChangingPassword(true)}>
              <Icon icon={faKey} />
              {t('changePassword.menu')}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => void handleLogout()}>
            <Icon icon={faRightFromBracket} />
            {t('common.logout')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ChangePasswordDialog open={isChangingPassword} onClose={() => setIsChangingPassword(false)} />
      <AccessTokensDialog open={isManagingTokens} onClose={() => setIsManagingTokens(false)} />
      {/* Waits for the profile, which says whether the account has a password to change. */}
      {profile && (
        <Suspense fallback={null}>
          <AccountParamWatcher onChangePassword={openChangePassword} />
        </Suspense>
      )}
    </>
  );
}
