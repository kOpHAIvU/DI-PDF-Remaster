import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ClientsModule, Transport } from '@nestjs/microservices';

import { RedisModule } from '@/common/redis/redis.module';

import { SEARCH_INDEX_QUEUE, SEARCH_QUEUE_CLIENT } from './search-queue.constants';
import { SearchIndexQueue } from './search-queue.service';
import { rabbitMqUrl } from './search.config';

/** Only the publisher, so any module can queue index updates without depending on the search module. */
@Module({
  imports: [
    RedisModule,
    ClientsModule.registerAsync([
      {
        name: SEARCH_QUEUE_CLIENT,
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          transport: Transport.RMQ,
          options: {
            urls: [rabbitMqUrl(config)],
            queue: SEARCH_INDEX_QUEUE,
            queueOptions: { durable: true },
            persistent: true,
          },
        }),
      },
    ]),
  ],
  providers: [SearchIndexQueue],
  exports: [SearchIndexQueue],
})
export class SearchQueueModule {}
