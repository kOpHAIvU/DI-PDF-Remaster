export interface UserAvatarProps {
  /** Used for the initials when there is no photo ("Vu Le" → "VL"). */
  name?: string | null;
  /** Photo URL; missing or blank shows the initials. */
  avatar?: string | null;
  /** Size and placement of the avatar, e.g. `size-8`. */
  className?: string;
  /** Text size of the initials, matched to the avatar size. */
  fallbackClassName?: string;
}
