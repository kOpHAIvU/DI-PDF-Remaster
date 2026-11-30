import { faGlobe, faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import logo from '~/assets/images/logo.png';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { LANGUAGE_OPTIONS, LANGUAGES } from '~/constants/language';
import { useAuth } from '~/contexts/AuthContext';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';
import { cn } from '~/lib/utils';
import { changeLanguage } from '~/localization';
import { getAvatarUrl } from '~/utils/user';

function LanguageMenu() {
  const { t, i18n } = useTranslation();
  const current = LANGUAGE_OPTIONS.find((option) => option.code === i18n.language) ?? LANGUAGE_OPTIONS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label={t('common.language')}
          className="gap-2 border-0 bg-white/90 text-[1.4rem] font-medium hover:bg-white"
        >
          <FontAwesomeIcon icon={faGlobe} />
          {current.label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {LANGUAGE_OPTIONS.map(({ code, label }) => (
          <DropdownMenuItem
            key={code}
            onClick={() => void changeLanguage(code as LANGUAGES)}
            className={cn(code === current.code && 'bg-muted')}
          >
            <FontAwesomeIcon icon={faGlobe} className="mr-2 h-4 w-4" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Header() {
  const { t } = useTranslation();
  const { isAuthenticated, profile, logout } = useAuth();
  const { goHome, goSignIn, goSignUp } = useAppNavigate();

  const handleLogout = () => {
    logout();
    goHome();
  };

  return (
    <header className="fixed top-0 z-10 flex h-[60px] w-full items-center bg-brand px-5 shadow-md transition-shadow hover:shadow-lg">
      <button
        type="button"
        className="flex min-w-[170px] cursor-pointer items-center gap-1.5 border-0 bg-transparent"
        onClick={() => goHome()}
      >
        <img className="h-[42px] w-[42px]" src={logo} alt="Logo" />
        <h1 className="text-[2rem] font-bold tracking-wide text-white">{t('app.brand')}</h1>
      </button>

      <div className="ml-auto flex items-center gap-3">
        <LanguageMenu />

        {isAuthenticated ? (
          <div className="flex items-center gap-3">
            <span className="hidden max-w-[200px] truncate text-[1.4rem] font-medium text-white sm:inline-block">
              {t('header.greeting', { name: profile?.fullName ?? '' })}
            </span>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" className="rounded-full ring-2 ring-white/50 transition-all hover:ring-white">
                  <img
                    className="h-[36px] w-[36px] cursor-pointer rounded-full object-cover"
                    src={getAvatarUrl(profile?.avatar)}
                    alt="Avatar"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-[160px]">
                <div className="px-2 py-1.5 text-xs text-muted-foreground sm:hidden">{profile?.fullName}</div>
                {profile?.gmail && (
                  <div className="max-w-[180px] truncate px-2 py-1 text-xs text-muted-foreground">{profile.gmail}</div>
                )}
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="cursor-pointer text-destructive focus:bg-destructive focus:text-destructive-foreground"
                >
                  <FontAwesomeIcon icon={faRightFromBracket} className="mr-2 h-4 w-4" />
                  <span>{t('common.logout')}</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="border-white/80 bg-transparent font-medium text-white hover:bg-white hover:text-black"
              onClick={() => goSignIn()}
            >
              {t('common.signIn')}
            </Button>
            <Button
              variant="default"
              size="sm"
              className="bg-white font-medium text-black hover:bg-white/90"
              onClick={() => goSignUp()}
            >
              {t('common.signUp')}
            </Button>
          </div>
        )}
      </div>
    </header>
  );
}

export default Header;
