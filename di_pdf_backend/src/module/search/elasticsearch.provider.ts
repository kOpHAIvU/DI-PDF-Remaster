import { Client } from '@elastic/elasticsearch';
import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { ELASTICSEARCH_CLIENT } from './search.constants';

/** One client for the app, from `ELASTICSEARCH_NODE` and (in production) `ELASTICSEARCH_API_KEY`. */
export const elasticsearchProvider: Provider = {
  provide: ELASTICSEARCH_CLIENT,
  inject: [ConfigService],
  useFactory: (config: ConfigService) => {
    const apiKey = config.get<string>('ELASTICSEARCH_API_KEY');
    return new Client({
      node: config.get<string>('ELASTICSEARCH_NODE') || 'http://localhost:9200',
      ...(apiKey ? { auth: { apiKey } } : {}),
      requestTimeout: 5_000,
      maxRetries: 1,
    });
  },
};
