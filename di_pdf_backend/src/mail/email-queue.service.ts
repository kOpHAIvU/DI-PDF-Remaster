import { Inject, Injectable, Logger } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { lastValueFrom } from 'rxjs';

import { nextEmailStep } from './email-retry';
import { EMAIL_CLIENT, EMAIL_DEAD_LETTER_CLIENT, EMAIL_DEAD_LETTER_PATTERN } from './email.constants';
import { DeadLetterEmail, EmailJobBase, EmailJobs, EmailPattern } from './email.types';

/**
 * The one way to send an email: queues a job on the durable email queue for `EmailConsumer`. Jobs carry only what the
 * template shows. `send` never throws, so a request doesn't fail because RabbitMQ is slow.
 */
@Injectable()
export class EmailQueue {
  private readonly logger = new Logger(EmailQueue.name);

  constructor(
    @Inject(EMAIL_CLIENT) private readonly client: ClientProxy,
    @Inject(EMAIL_DEAD_LETTER_CLIENT) private readonly deadLetter: ClientProxy,
  ) {}

  send<P extends EmailPattern>(pattern: P, job: EmailJobs[P]) {
    this.publish(pattern, { ...job, attempt: 1 }).catch((error: unknown) =>
      this.logger.warn(`Could not queue ${pattern}: ${String(error)}`),
    );
  }

  /**
   * After a failed send: waits, then queues the job again with the next attempt number, or parks it in the
   * dead-letter queue after the last attempt. Throws if RabbitMQ refuses, so the caller can requeue the original.
   */
  async retryOrPark(pattern: EmailPattern, job: EmailJobBase, error: unknown) {
    const step = nextEmailStep(job.attempt);
    if (step.kind === 'retry') {
      this.logger.warn(
        `${pattern} attempt ${job.attempt ?? 1} failed, retrying in ${step.delayMs} ms: ${String(error)}`,
      );
      await new Promise((resolve) => setTimeout(resolve, step.delayMs));
      await this.publish(pattern, { ...job, attempt: step.attempt });
      return;
    }
    this.logger.error(`${pattern} failed after ${job.attempt ?? 1} attempts, moved to the dead-letter queue`);
    const parked: DeadLetterEmail = { pattern, job, error: String(error), failedAt: new Date().toISOString() };
    await lastValueFrom(this.deadLetter.emit(EMAIL_DEAD_LETTER_PATTERN, parked), { defaultValue: undefined });
  }

  private async publish(pattern: EmailPattern, job: EmailJobBase) {
    await lastValueFrom(this.client.emit(pattern, job), { defaultValue: undefined });
  }
}
