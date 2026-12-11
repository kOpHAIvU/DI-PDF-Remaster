import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';

import { rabbitMqUrl } from '@/module/search/search.config';

import { EmailQueue } from './email-queue.service';
import { EmailRenderer } from './email-renderer';
import { EMAIL_CLIENT, EMAIL_DEAD_LETTER_CLIENT, EMAIL_DEAD_LETTER_QUEUE, EMAIL_QUEUE } from './email.constants';
import { EmailConsumer } from './email.consumer';

const durableClient = (name: string, queue: string) => ({
  name,
  imports: [ConfigModule],
  inject: [ConfigService],
  useFactory: (config: ConfigService) => ({
    transport: Transport.RMQ as const,
    options: {
      urls: [rabbitMqUrl(config)],
      queue,
      queueOptions: { durable: true },
      persistent: true,
    },
  }),
});

@Module({
  imports: [
    ClientsModule.registerAsync([
      durableClient(EMAIL_CLIENT, EMAIL_QUEUE),
      durableClient(EMAIL_DEAD_LETTER_CLIENT, EMAIL_DEAD_LETTER_QUEUE),
    ]),
  ],
  controllers: [EmailConsumer],
  providers: [EmailQueue, { provide: EmailRenderer, useFactory: () => new EmailRenderer() }],
  exports: [EmailQueue],
})
export class EmailModule {}
