import {
  Global,
  Inject,
  Logger,
  Module,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Redis } from 'ioredis';

import { REDIS } from './redis.constants';
import { RedisCacheService } from './redis-cache.service';

@Global()
@Module({
  providers: [
    {
      provide: REDIS,
      useFactory: (): Redis => {
        const redis = new Redis(
          process.env.REDIS_URL ?? 'redis://localhost:6379',
          {
            maxRetriesPerRequest: null,
            enableOfflineQueue: false,
            lazyConnect: false,
          },
        );
        redis.on('error', (error) => {
          Logger.warn(
            `Redis connection error: ${error.message}`,
            RedisModule.name,
          );
        });
        return redis;
      },
    },
    RedisCacheService,
  ],
  exports: [REDIS, RedisCacheService],
})
export class RedisModule implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisModule.name);

  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  onModuleInit(): Promise<void> {
    return new Promise((resolve) => {
      if (this.redis.status === 'ready') {
        resolve();
        return;
      }
      this.redis.once('ready', () => resolve());
    });
  }

  onModuleDestroy(): void {
    this.redis.disconnect();
  }
}
