import { CanActivate, ExecutionContext, HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import Redis from 'ioredis';

import { RATE_LIMIT_METADATA } from './search-rate-limit.constants';
import { RateLimitRule } from './search-rate-limit.types';
import { RATE_LIMIT_KEY_PREFIX, RATE_LIMIT_WINDOW_SECONDS, RATE_LIMITED } from './search.constants';

/**
 * Per-user counter in Redis for one fixed window. Past the limit: `429` with `Retry-After`. If Redis is down the
 * request goes through: a missing counter must not take search down.
 */
@Injectable()
export class SearchRateLimitGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
  ) {}

  async canActivate(context: ExecutionContext) {
    const rule = this.reflector.get<RateLimitRule | undefined>(RATE_LIMIT_METADATA, context.getHandler());
    const http = context.switchToHttp();
    const req = http.getRequest<{ user?: { _id: string } }>();
    if (!rule || !req.user?._id) return true;

    const window = Math.floor(Date.now() / 1000 / RATE_LIMIT_WINDOW_SECONDS);
    const key = `${RATE_LIMIT_KEY_PREFIX}${rule.name}:${req.user._id}:${window}`;
    let count: number;
    try {
      count = await this.redis.incr(key);
      if (count === 1) await this.redis.expire(key, RATE_LIMIT_WINDOW_SECONDS);
    } catch {
      return true;
    }
    if (count <= rule.limit) return true;

    const retryAfter = RATE_LIMIT_WINDOW_SECONDS - (Math.floor(Date.now() / 1000) % RATE_LIMIT_WINDOW_SECONDS);
    http
      .getResponse<{ setHeader: (name: string, value: string) => void }>()
      .setHeader('Retry-After', String(retryAfter));
    throw new HttpException(RATE_LIMITED, HttpStatus.TOO_MANY_REQUESTS);
  }
}
