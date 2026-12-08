import { Badge, cn, Icon, Tooltip, TooltipContent, TooltipTrigger } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';
import { ACCESS } from '~/services/types';

import { ACCESS_BADGE } from './constants';
import { AccessBadgeProps } from './types';

/** "Owner" / "Can edit" / "Can view". On files shared with you, the tooltip names the owner. */
export function AccessBadge({ row, className }: AccessBadgeProps) {
  const { t } = useTranslation();
  const style = ACCESS_BADGE[row.access] ?? ACCESS_BADGE[ACCESS.VIEW];
  const badge = (
    <Badge variant={style.variant} className={cn('relative z-10', className)}>
      <Icon icon={style.icon} />
      {t(style.labelKey)}
    </Badge>
  );

  if (row.access === ACCESS.OWNER || !row.owner.fullName) return badge;

  const ownedBy = t('dashboard.ownedBy', { name: row.owner.fullName });
  return (
    <Tooltip>
      {/* Focusable, so keyboard users can read who owns the file too. */}
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={`${t(style.labelKey)}. ${ownedBy}`}
          className="relative z-10 rounded-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          onClick={(event) => event.stopPropagation()}
        >
          {badge}
        </button>
      </TooltipTrigger>
      <TooltipContent>{ownedBy}</TooltipContent>
    </Tooltip>
  );
}
