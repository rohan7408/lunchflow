export const REDIS_URL =
  process.env.REDIS_URL ?? 'redis://localhost:6379';

export const QUEUE_PREFIX = process.env.REDIS_QUEUE_PREFIX ?? 'launchflow';

export const QUEUES = {
  email: 'email',
  invoice: 'invoice',
  notification: 'notification',
  analytics: 'analytics',
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];
