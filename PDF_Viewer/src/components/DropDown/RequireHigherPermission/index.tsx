import { useTranslation } from '~/hooks/useTranslation';

export function RequireHigherPermission() {
  const { t } = useTranslation();

  return (
    <div className="rounded-md border border-border bg-card p-3 text-[1.4rem] text-muted-foreground shadow-md">
      {t('annotation.noPermission')}
    </div>
  );
}
