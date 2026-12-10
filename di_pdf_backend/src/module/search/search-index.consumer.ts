import { Controller, Logger } from '@nestjs/common';
import { Ctx, EventPattern, Payload, RmqContext } from '@nestjs/microservices';

import { SearchIndexer } from './search-indexer.service';
import { SEARCH_INDEX_PATTERN } from './search-queue.constants';
import { SearchIndexMessage } from './search-queue.types';
import { RETRY_DELAY_MS } from './search.consumer.constants';

/**
 * Reads the durable `search_index` queue (manual acks, one message at a time). A message is acknowledged once the
 * index is written; when Elasticsearch is down it goes back on the queue after a pause, so nothing is lost.
 */
@Controller()
export class SearchIndexConsumer {
  private readonly logger = new Logger(SearchIndexConsumer.name);

  constructor(private readonly indexer: SearchIndexer) {}

  @EventPattern(SEARCH_INDEX_PATTERN)
  async handle(@Payload() message: SearchIndexMessage, @Ctx() context: RmqContext) {
    const channel = context.getChannelRef() as {
      ack: (msg: unknown) => void;
      nack: (msg: unknown, allUpTo: boolean, requeue: boolean) => void;
    };
    const raw = context.getMessage();
    try {
      await this.process(message);
      channel.ack(raw);
    } catch (error) {
      this.logger.warn(`Index ${message?.type} ${message?.fileId} failed, retrying: ${String(error)}`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      channel.nack(raw, false, true);
    }
  }

  private async process(message: SearchIndexMessage) {
    if (!message?.fileId) return;
    if (message.type === 'file.delete') return this.indexer.remove(message.fileId);
    if (message.type === 'file.content') return this.indexer.indexContent(message.fileId);
    return this.indexer.indexMetadata(message.fileId);
  }
}
