import { Inject, Injectable, Logger } from '@nestjs/common';
import { Redis } from 'ioredis';

import { REDIS } from './redis.constants';

export const CACHE_NAMESPACE = 'lf:cache';

@Injectable()
export class RedisCacheService {
  private readonly logger = new Logger(RedisCacheService.name);

  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  /**
   * Builds a tenant-scoped cache key, e.g. `lf:cache:{tenantId}:{scope}:{key}`.
   * The tenantId is embedded so different tenants never share cached data.
   */
  key(tenantId: string, scope: string, key: string): string {
    return `${CACHE_NAMESPACE}:${tenantId}:${scope}:${key}`;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await this.redis.get(key);
      if (!raw) {
        return null;
      }
      return JSON.parse(raw) as T;
    } catch (error) {
      this.logger.warn(
        `Cache read failed for ${key}`,
        error instanceof Error ? error.stack : String(error),
      );
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    try {
      await this.redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch (error) {
      this.logger.warn(
        `Cache write failed for ${key}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.redis.del(key);
    } catch (error) {
      this.logger.warn(
        `Cache delete failed for ${key}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /**
   * Returns the cached value for `key` or computes it with `loader`,
   * storing the result under `key` for `ttlSeconds`.
   */
  async getOrSet<T>(
    key: string,
    ttlSeconds: number,
    loader: () => Promise<T>,
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }
    const value = await loader();
    await this.set(key, value, ttlSeconds);
    return value;
  }

  /** Deletes every cached key for a tenant (used to invalidate on writes). */
  async invalidateTenant(tenantId: string): Promise<void> {
    await this.invalidatePattern(`${CACHE_NAMESPACE}:${tenantId}:*`);
  }

  /** Deletes all keys matching a pattern using a non-blocking SCAN. */
  async invalidatePattern(pattern: string): Promise<void> {
    try {
      const keys: string[] = [];
      const stream = this.redis.scanStream({ match: pattern, count: 100 });
      await new Promise<void>((resolve, reject) => {
        stream.on('data', (chunk: string[]) => keys.push(...chunk));
        stream.on('end', () => resolve());
        stream.on('error', (error) => reject(error));
      });
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } catch (error) {
      this.logger.warn(
        `Cache invalidation failed for pattern ${pattern}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
