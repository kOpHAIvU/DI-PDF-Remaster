import { ApiError } from '~/services/apiClient';

export interface ResendActivationProps {
  /** Sends the activation email again. */
  send: () => Promise<unknown>;
  /** Epoch ms when the button first unlocks; set it when an email went out just before this mounted. */
  initialUnlockAt?: number;
  /** The server refused for a reason other than the cooldown (e.g. the account is gone or already active). */
  onRejected?: (error: ApiError) => void;
  /** Button style: primary where resending is the screen's main action, `outline` beside another primary. */
  variant?: 'default' | 'outline';
}
