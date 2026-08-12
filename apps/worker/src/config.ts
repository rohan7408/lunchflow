import { QUEUE_NAMES, QueueName } from '@launchflow/shared';

export { QUEUE_NAMES };
export type { QueueName };

export const REDIS_URL =
  process.env.REDIS_URL ?? 'redis://localhost:6379';

export const QUEUE_PREFIX = process.env.REDIS_QUEUE_PREFIX ?? 'launchflow';
