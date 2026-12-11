import { ConfigService } from '@nestjs/config';

import { DEFAULT_REDIS_URL } from './redis.constants';

import type { RedisOptions } from 'ioredis';

export const redisUrl = (config: Pick<ConfigService, 'get'>) => config.get<string>('REDIS_URL') || DEFAULT_REDIS_URL;

/**
 * REDIS_URL as ioredis options, shared by the Redis client and the Redis microservice transport
 * (the transport takes options, not a URL). `rediss://` turns on TLS.
 */
export const redisOptions = (config: Pick<ConfigService, 'get'>): RedisOptions => {
  const url = new URL(redisUrl(config));
  return {
    host: url.hostname,
    port: Number(url.port) || 6379,
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    tls: url.protocol === 'rediss:' ? {} : undefined,
  };
};
