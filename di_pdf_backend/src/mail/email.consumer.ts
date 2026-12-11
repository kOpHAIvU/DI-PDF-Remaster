import { Controller, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';
import { MailerService } from '@nestjs-modules/mailer';

import { createUnsubscribeToken, unsubscribeSecret } from '@/common/helpers/unsubscribe-token';

import { EmailQueue } from './email-queue.service';
import { EmailRenderer } from './email-renderer';
import { EMAIL_LOGO_ATTACHMENT, EMAIL_PATTERN } from './email.constants';
import {
  ActivationEmailJob,
  EmailJobBase,
  EmailPattern,
  NotificationEmailJob,
  ResetPasswordEmailJob,
  SummaryEmailJob,
} from './email.types';
import { BuiltEmail, buildNotificationEmail, buildSummaryEmail, EmailLinks } from './notification-email';

/**
 * Reads the durable email queue with manual acks. A job is acknowledged once the mail server took the email; a failed
 * send is queued again with a growing pause, and after the last attempt it goes to the dead-letter queue.
 */
@Controller()
export class EmailConsumer {
  private readonly logger = new Logger(EmailConsumer.name);

  constructor(
    private readonly mailerService: MailerService,
    private readonly renderer: EmailRenderer,
    private readonly queue: EmailQueue,
    private readonly config: ConfigService,
  ) {}

  @EventPattern(EMAIL_PATTERN.ACTIVATION)
  async handleSendActivationEmail(@Payload() job: ActivationEmailJob, @Ctx() context: RmqContext) {
    await this.run(EMAIL_PATTERN.ACTIVATION, job, context, () =>
      this.sendTemplate(job.to, 'Activate your DI-PDF account', 'register', {
        url: this.frontendUrl(),
        name: job.name,
        activationCode: job.code,
      }),
    );
  }

  @EventPattern(EMAIL_PATTERN.RESET_PASSWORD)
  async handleSendResetPasswordEmail(@Payload() job: ResetPasswordEmailJob, @Ctx() context: RmqContext) {
    await this.run(EMAIL_PATTERN.RESET_PASSWORD, job, context, () =>
      this.sendTemplate(job.to, 'Reset your DI-PDF password', 'reset-password', {
        name: job.name,
        minutes: job.minutes,
        resetUrl: `${this.frontendUrl()}/auth/reset-password?token=${job.token}`,
      }),
    );
  }

  @EventPattern(EMAIL_PATTERN.NOTIFICATION)
  async handleSendNotification(@Payload() job: NotificationEmailJob, @Ctx() context: RmqContext) {
    await this.run(EMAIL_PATTERN.NOTIFICATION, job, context, () =>
      this.sendBuilt(job.to, buildNotificationEmail(job, this.links())),
    );
  }

  @EventPattern(EMAIL_PATTERN.SUMMARY)
  async handleSendSummary(@Payload() job: SummaryEmailJob, @Ctx() context: RmqContext) {
    await this.run(EMAIL_PATTERN.SUMMARY, job, context, () =>
      this.sendBuilt(job.to, buildSummaryEmail(job, this.links())),
    );
  }

  private sendBuilt(to: string, email: BuiltEmail) {
    return this.sendTemplate(to, email.subject, email.template, email.context, email.headers);
  }

  /** Renders the HTML and plain-text parts and sends them with the logo attached. */
  private async sendTemplate(
    to: string,
    subject: string,
    template: string,
    context: object,
    headers: Record<string, string> = {},
  ) {
    const { html, text } = this.renderer.render(template, context);
    await this.mailerService.sendMail({ to, subject, html, text, headers, attachments: [EMAIL_LOGO_ATTACHMENT] });
  }

  private links(): EmailLinks {
    const secret = unsubscribeSecret(this.config);
    return {
      app: this.frontendUrl(),
      api: this.config.get<string>('API_PUBLIC_URL') || null,
      unsubscribeToken: (userId, type) => createUnsubscribeToken(userId, type, secret),
    };
  }

  private async run(pattern: EmailPattern, job: EmailJobBase, context: RmqContext, send: () => Promise<unknown>) {
    const channel = context.getChannelRef() as {
      ack: (msg: unknown) => void;
      nack: (msg: unknown, allUpTo: boolean, requeue: boolean) => void;
    };
    const raw = context.getMessage();
    try {
      await send();
      channel.ack(raw);
      return;
    } catch (error) {
      try {
        await this.queue.retryOrPark(pattern, job, error);
        channel.ack(raw);
      } catch (queueError) {
        // Couldn't queue the retry: leave the original on the queue rather than lose it.
        this.logger.warn(`Could not retry ${pattern}, requeueing: ${String(queueError)}`);
        channel.nack(raw, false, true);
      }
    }
  }

  private frontendUrl() {
    return this.config.get<string>('FE_URI') ?? '';
  }
}
