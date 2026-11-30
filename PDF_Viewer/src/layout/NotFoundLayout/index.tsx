import { Button } from '~/components/ui/button';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

function NotFoundLayout() {
  const { t } = useTranslation();
  const { goHome } = useAppNavigate();

  return (
    <div className="flex h-screen flex-col items-center justify-center bg-background">
      <h1 className="text-[2rem] font-bold text-destructive">{t('notFound.error')}</h1>
      <p className="text-[8rem] font-black leading-none">404</p>
      <h2 className="mb-6 text-[2.4rem]">{t('notFound.pageNotFound')}</h2>
      <Button variant="brand" onClick={() => goHome()}>
        {t('common.goToDashboard')}
      </Button>
    </div>
  );
}

export default NotFoundLayout;
