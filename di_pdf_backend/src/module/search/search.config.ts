import { ConfigService } from '@nestjs/config';

import { DEFAULT_RABBITMQ_URL } from './search-queue.constants';

/** `SEARCH_ENABLED=true` turns on indexing and Elasticsearch search (rollout phase 2). */
export const isSearchEnabled = (config: Pick<ConfigService, 'get'>) =>
  String(config.get<string>('SEARCH_ENABLED') ?? '').toLowerCase() === 'true';

export const rabbitMqUrl = (config: Pick<ConfigService, 'get'>) =>
  config.get<string>('RABBITMQ_URL') || DEFAULT_RABBITMQ_URL;
