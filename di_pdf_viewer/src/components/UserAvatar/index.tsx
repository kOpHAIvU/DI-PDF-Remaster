import { Avatar, AvatarFallback, AvatarImage, cn } from '@vulh/dsys';

import { getAvatarUrl, getInitials } from '~/utils/user';

import { UserAvatarProps } from './types';

/**
 * A person's photo, or their initials when they have none ("Vu Le" → "VL"). The initials also show while the photo
 * loads or if it fails. With no name either, dsys shows its user icon. Decorative: the name is always shown beside it.
 */
export function UserAvatar({ name, avatar, className, fallbackClassName }: UserAvatarProps) {
  const src = getAvatarUrl(avatar);
  const initials = getInitials(name);

  return (
    <Avatar className={className}>
      {src && <AvatarImage src={src} alt="" />}
      <AvatarFallback className={cn('bg-accent font-medium text-accent-foreground', fallbackClassName)}>
        {initials || undefined}
      </AvatarFallback>
    </Avatar>
  );
}
