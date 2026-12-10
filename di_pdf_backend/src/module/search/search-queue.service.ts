import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClientProxy } from '@nestjs/microservices';
import Redis from 'ioredis';
import { Types } from 'mongoose';

import {
  NOTES_DEBOUNCE_KEY_PREFIX,
  NOTES_DEBOUNCE_SECONDS,
  SEARCH_INDEX_PATTERN,
  SEARCH_QUEUE_CLIENT,
} from './search-queue.constants';
import { SearchIndexMessageType } from './search-queue.types';
import { isSearchEnabled } from './search.config';

/**
 * Publishes "this file changed" to the durable `search_index` queue. Never throws: an upload or a share change must
 * not fail because RabbitMQ or Elasticsearch is slow. Does nothing while `SEARCH_ENABLED` is off.
 */
@Injectable()
export class SearchIndexQueue {
  private readonly logger = new Logger(SearchIndexQueue.name);
  private readonly enabled: boolean;

  constructor(
    @Inject(SEARCH_QUEUE_CLIENT) private readonly client: ClientProxy,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
    configService: ConfigService,
  ) {
    this.enabled = isSearchEnabled(configService);
  }

  publish(type: SearchIndexMessageType, fileIds: (Types.ObjectId | string)[]) {
    if (!this.enabled) return;
    for (const id of fileIds) {
      try {
        this.client.emit(SEARCH_INDEX_PATTERN, { type, fileId: id.toString() }).subscribe({
          error: (error) => this.logger.warn(`Could not queue ${type}: ${String(error)}`),
        });
      } catch (error) {
        this.logger.warn(`Could not queue ${type}: ${String(error)}`);
      }
    }
  }

  /**
   * After an annotation save: re-index the file's notes at most once per `NOTES_DEBOUNCE_SECONDS`. The first save in
   * a window schedules one update at its end, which reads every note saved meanwhile.
   */
  async notesChanged(fileId: string) {
    if (!this.enabled) return;
    try {
      const first = await this.redis.set(
        `${NOTES_DEBOUNCE_KEY_PREFIX}${fileId}`,
        '1',
        'EX',
        NOTES_DEBOUNCE_SECONDS,
        'NX',
      );
      if (!first) return;
      setTimeout(() => this.publish('file.upsert', [fileId]), NOTES_DEBOUNCE_SECONDS * 1000).unref();
    } catch (error) {
      this.logger.warn(`Could not debounce a notes update: ${String(error)}`);
    }
  }
}
