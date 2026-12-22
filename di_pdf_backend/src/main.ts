import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { useContainer } from 'class-validator';

import { AppModule } from './app.module';
import { ResponseInterceptor } from './common/Interceptor/response.interceptor';
import { redisOptions } from './common/redis/redis.config';
import { EMAIL_PREFETCH, EMAIL_QUEUE } from './mail/email.constants';
import { isOcrEnabled } from './module/ocr/ocr.config';
import { OCR_RESULTS_QUEUE } from './module/ocr/ocr.constants';
import { SEARCH_INDEX_QUEUE } from './module/search/search-queue.constants';
import { isSearchEnabled, rabbitMqUrl } from './module/search/search.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalInterceptors(new ResponseInterceptor());
  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT');

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.REDIS,
    options: redisOptions(configService),
  });

  // Emails: a durable queue, acknowledged only once the mail server took the email (retries in EmailConsumer).
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.RMQ,
    options: {
      urls: [rabbitMqUrl(configService)],
      queue: EMAIL_QUEUE,
      queueOptions: { durable: true },
      noAck: false,
      prefetchCount: EMAIL_PREFETCH,
    },
  });

  // Search index updates: a durable queue, acknowledged only once Elasticsearch has the change.
  if (isSearchEnabled(configService)) {
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.RMQ,
      options: {
        urls: [rabbitMqUrl(configService)],
        queue: SEARCH_INDEX_QUEUE,
        queueOptions: { durable: true },
        noAck: false,
        prefetchCount: 1,
      },
    });
  }

  // OCR results from the worker (docs/design/ocr-worker-design.md): acknowledged once stored in MongoDB.
  if (isOcrEnabled(configService)) {
    app.connectMicroservice<MicroserviceOptions>({
      transport: Transport.RMQ,
      options: {
        urls: [rabbitMqUrl(configService)],
        queue: OCR_RESULTS_QUEUE,
        queueOptions: { durable: true },
        noAck: false,
        prefetchCount: 1,
      },
    });
  }

  await app.startAllMicroservices();

  useContainer(app.select(AppModule), { fallbackOnErrors: true });

  app.setGlobalPrefix('api', { exclude: [''] });

  app.enableCors({
    origin: process.env.FE_URI,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    // X-Socket-Id: a save names the editor's socket so the change isn't echoed back to it (annotations.controller).
    allowedHeaders: 'Content-Type, Authorization, If-Modified-Since, X-Socket-Id',
    credentials: true,
  });

  if (port === undefined) {
    throw new Error('PORT configuration is not set');
  }

  await app.listen(port);
}
void bootstrap();
