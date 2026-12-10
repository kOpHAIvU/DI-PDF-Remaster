import { faStar as faStarRegular } from '@fortawesome/free-regular-svg-icons';
import { faStar } from '@fortawesome/free-solid-svg-icons';
import { Button, cn, Icon } from '@vulh/dsys';

import { useTranslation } from '~/hooks/useTranslation';

import { StarButtonProps } from './types';

/** Star toggle on cards and rows (design spec 5.4). Per person: nobody else sees your stars. */
export function StarButton({ fileName, starred, onToggle, className }: StarButtonProps) {
  const { t } = useTranslation();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-pressed={starred}
      aria-label={t(starred ? 'star.remove' : 'star.add', { name: fileName })}
      className={cn(starred ? 'text-warning' : 'text-muted-foreground', className)}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onToggle();
      }}
    >
      <Icon icon={starred ? faStar : faStarRegular} />
    </Button>
  );
}
