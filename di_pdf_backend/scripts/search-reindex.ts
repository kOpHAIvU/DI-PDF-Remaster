/**
 * Rebuilds the search index from MongoDB + S3 with no downtime: creates `<alias>_v<timestamp>`, indexes every file
 * into it in batches, then points the alias at it and drops the old index. Also how existing files get indexed the
 * first time (backfill). Files that no longer exist simply aren't in the new index.
 *
 *   npm run search:reindex
 */
import { Client } from '@elastic/elasticsearch';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { AppModule } from '../src/app.module';
import { PdfFile } from '../src/module/pdf-files/schemas/pdf-file.schema';
import { SearchIndexer } from '../src/module/search/search-indexer.service';
import { ELASTICSEARCH_CLIENT, REINDEX_BATCH_SIZE } from '../src/module/search/search.constants';

async function main() {
  const logger = new Logger('search:reindex');
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn', 'log'] });
  try {
    const es = app.get<Client>(ELASTICSEARCH_CLIENT);
    const indexer = app.get(SearchIndexer);
    const files = app.get<Model<PdfFile>>(getModelToken(PdfFile.name));

    const target = `${indexer.alias}_v${Date.now()}`;
    await indexer.createIndex(target, false);
    logger.log(`Indexing into ${target}`);

    let done = 0;
    let lastId: unknown = null;
    for (;;) {
      const batch = await files
        .find(lastId ? { _id: { $gt: lastId } } : {})
        .sort({ _id: 1 })
        .limit(REINDEX_BATCH_SIZE)
        .select('_id')
        .lean();
      if (batch.length === 0) break;
      for (const file of batch) {
        try {
          await indexer.indexContent(file._id.toString(), target);
        } catch (error) {
          logger.warn(`Skipped ${file._id.toString()}: ${String(error)}`);
        }
      }
      done += batch.length;
      lastId = batch[batch.length - 1]._id;
      logger.log(`${done} files`);
    }

    await es.indices.refresh({ index: target });
    const current = (await es.indices.existsAlias({ name: indexer.alias }))
      ? Object.keys(await es.indices.getAlias({ name: indexer.alias }))
      : [];
    await es.indices.updateAliases({
      actions: [
        ...current.map((index) => ({ remove: { index, alias: indexer.alias } })),
        { add: { index: target, alias: indexer.alias } },
      ],
    });
    for (const index of current) await es.indices.delete({ index });
    logger.log(`${indexer.alias} → ${target} (${done} files)`);
  } finally {
    await app.close();
  }
}

void main().then(
  () => process.exit(0),
  (error) => {
    new Logger('search:reindex').error(String(error));
    process.exit(1);
  },
);
