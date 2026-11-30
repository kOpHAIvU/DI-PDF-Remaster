import { Global, Logger, Module } from '@nestjs/common';
import Redis from 'ioredis';

@Global()
@Module({
  providers: [
    {
      provide: 'REDIS_CLIENT',
      useFactory: () => {
        const logger = new Logger('Redis');
        const client = new Redis({
          host: 'localhost',
          port: 6379,
        });

        client.on('connect', () => {
          logger.log('Redis connected');
        });

        client.on('error', (err) => {
          logger.error(`Redis error: ${err.message}`);
        });

        return client;
      },
    },
  ],
  exports: ['REDIS_CLIENT'],
})
export class RedisModule {}
