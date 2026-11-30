import noPermission from '~/assets/images/no-permission.jpg';
import { Button } from '~/components/ui/button';
import { useAppNavigate } from '~/hooks/useAppNavigate';
import { useTranslation } from '~/hooks/useTranslation';

export function NoPermission() {
  const { t } = useTranslation();
  const { goHome } = useAppNavigate();

  return (
    <div className="flex h-full items-center justify-center gap-8 p-6">
      <img className="h-[245px] w-[245px] object-contain" src={noPermission} alt="no permission" />
      <div className="flex flex-col gap-3">
        <h1 className="text-[2.6rem] font-bold text-foreground">{t('viewer.noPermissionTitle')}</h1>
        <h2 className="text-[1.8rem] font-normal text-muted-foreground">{t('viewer.noPermission')}</h2>
        <div>
          <Button
            variant="brand"
            size="lg"
            className="mt-4 rounded-xl text-[1.6rem] font-semibold"
            onClick={() => goHome()}
          >
            {t('common.goToDashboard')}
          </Button>
        </div>
      </div>
    </div>
  );
}
