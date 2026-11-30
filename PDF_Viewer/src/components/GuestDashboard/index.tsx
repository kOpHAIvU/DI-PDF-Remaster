import { faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';

import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

export function GuestDashboard() {
  const { t } = useTranslation();
  const { goSignIn } = useAppNavigate();

  return (
    <div className="flex h-[calc(100vh-60px)] flex-col items-center justify-center gap-2.5">
      <FontAwesomeIcon className="text-[4rem] text-gray-400" icon={faUser} />
      <h1 className="flex gap-1.5 text-[2rem] font-normal">
        {t('guestDashboard.please')}
        <button type="button" className="cursor-pointer font-bold text-brand" onClick={() => goSignIn()}>
          {t('common.signIn')}
        </button>
        {t('guestDashboard.experienceMore')}
      </h1>
    </div>
  );
}
