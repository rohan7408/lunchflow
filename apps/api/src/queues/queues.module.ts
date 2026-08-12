import { Global, Module } from '@nestjs/common';

import { QueuesService } from './queues.service';

/**
 * Global module so any feature can enqueue background jobs without importing
 * it explicitly. The service itself is a fail-open producer facade.
 */
@Global()
@Module({
  providers: [QueuesService],
  exports: [QueuesService],
})
export class QueuesModule {}
