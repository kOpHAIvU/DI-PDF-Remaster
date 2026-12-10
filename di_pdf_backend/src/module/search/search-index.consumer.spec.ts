import { RmqContext } from '@nestjs/microservices';

import { SearchIndexConsumer } from './search-index.consumer';
import { SearchIndexer } from './search-indexer.service';

jest.mock('./search.consumer.constants', () => ({ RETRY_DELAY_MS: 0 }));

const context = () => {
  const channel = { ack: jest.fn(), nack: jest.fn() };
  const message = { content: 'raw' };
  return {
    channel,
    message,
    ctx: { getChannelRef: () => channel, getMessage: () => message } as unknown as RmqContext,
  };
};

describe('SearchIndexConsumer', () => {
  let indexer: Record<string, jest.Mock>;
  let consumer: SearchIndexConsumer;

  beforeEach(() => {
    indexer = {
      remove: jest.fn().mockResolvedValue(undefined),
      indexContent: jest.fn().mockResolvedValue(undefined),
      indexMetadata: jest.fn().mockResolvedValue(undefined),
    };
    consumer = new SearchIndexConsumer(indexer as unknown as SearchIndexer);
  });

  it('dispatches each message type and acknowledges it', async () => {
    for (const [type, method] of [
      ['file.content', 'indexContent'],
      ['file.upsert', 'indexMetadata'],
      ['file.delete', 'remove'],
    ] as const) {
      const { ctx, channel, message } = context();
      await consumer.handle({ type, fileId: 'f1' }, ctx);
      expect(indexer[method]).toHaveBeenCalledWith('f1');
      expect(channel.ack).toHaveBeenCalledWith(message);
    }
  });

  it('is safe to run the same message twice, or a delete before an upsert', async () => {
    await consumer.handle({ type: 'file.upsert', fileId: 'f1' }, context().ctx);
    await consumer.handle({ type: 'file.upsert', fileId: 'f1' }, context().ctx);
    await consumer.handle({ type: 'file.delete', fileId: 'f1' }, context().ctx);
    await consumer.handle({ type: 'file.upsert', fileId: 'f1' }, context().ctx);
    // The indexer reads MongoDB each time, so the last call decides; nothing throws or is lost.
    expect(indexer.indexMetadata).toHaveBeenCalledTimes(3);
  });

  it('puts the message back on the queue when Elasticsearch fails', async () => {
    indexer.indexMetadata.mockRejectedValue(new Error('ES down'));
    const { ctx, channel, message } = context();
    await consumer.handle({ type: 'file.upsert', fileId: 'f1' }, ctx);
    expect(channel.ack).not.toHaveBeenCalled();
    expect(channel.nack).toHaveBeenCalledWith(message, false, true);
  });
});
