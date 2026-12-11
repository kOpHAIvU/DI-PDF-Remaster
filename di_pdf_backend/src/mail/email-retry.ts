import { EMAIL_RETRY_DELAYS_MS } from './email.constants';

export type EmailRetryStep = { kind: 'retry'; delayMs: number; attempt: number } | { kind: 'dead' };

/** After attempt `attempt` failed: try again after a growing pause, or give up after the last one. */
export function nextEmailStep(attempt: number | undefined): EmailRetryStep {
  const current = attempt && attempt > 0 ? attempt : 1;
  const delayMs = EMAIL_RETRY_DELAYS_MS[current - 1];
  return delayMs === undefined ? { kind: 'dead' } : { kind: 'retry', delayMs, attempt: current + 1 };
}
