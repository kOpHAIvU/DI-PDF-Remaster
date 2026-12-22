import { faClock } from '@fortawesome/free-regular-svg-icons';
import { faLinkSlash, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';

export const ACTIVATION_SESSION_MS = 30 * 60 * 1000;

export const MESSAGE_ICONS = {
  expired: faClock,
  invalid: faLinkSlash,
  failed: faTriangleExclamation,
} as const;
