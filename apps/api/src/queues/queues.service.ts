import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

import {
  AnalyticsJobData,
  EmailJobData,
  EmailJobName,
  InvoiceEmailJobData,
  INVOICE_JOBS,
  NotificationJobData,
  NotificationJobName,
  QUEUE_NAMES,
  QueueName,
} from '@launchflow/shared';

/**
 * BullMQ producer facade. Owns one queue per queue name and exposes typed
 * enqueue helpers. Producers intentionally use dedicated Redis connections
 * (BullMQ recommends not sharing connections) and are fail-open: a Redis
 * outage logs a warning instead of breaking the request that triggered it.
 */
@Injectable()
export class QueuesService implements OnModuleDestroy {
  private readonly logger = new Logger(QueuesService.name);
  private readonly queues = new Map<QueueName, Queue>();
  private readonly connections: Redis[] = [];

  constructor(private readonly config: ConfigService) {}

  private queue(name: QueueName): Queue {
    let queue = this.queues.get(name);
    if (!queue) {
      const connection = new Redis(
        this.config.get<string>('REDIS_URL', 'redis://localhost:6379'),
        {
          maxRetriesPerRequest: null,
          enableOfflineQueue: false,
        },
      );
      connection.on('error', (error) => {
        this.logger.warn(`[${name}] queue Redis error: ${error.message}`);
      });
      this.connections.push(connection);

      queue = new Queue(name, {
        connection,
        prefix: this.config.get<string>('REDIS_QUEUE_PREFIX', 'launchflow'),
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: 'exponential', delay: 1000 },
          removeOnComplete: 1000,
          removeOnFail: 5000,
        },
      });
      this.queues.set(name, queue);
    }
    return queue;
  }

  async sendEmail(name: EmailJobName, data: EmailJobData): Promise<void> {
    await this.enqueue(QUEUE_NAMES.email, name, data);
  }

  async enqueueInvoice(data: InvoiceEmailJobData): Promise<void> {
    await this.enqueue(QUEUE_NAMES.invoice, INVOICE_JOBS.generated, data);
  }

  async enqueueNotification(
    name: NotificationJobName,
    data: NotificationJobData,
  ): Promise<void> {
    await this.enqueue(QUEUE_NAMES.notification, name, data);
  }

  async enqueueAnalytics(data: AnalyticsJobData): Promise<void> {
    await this.enqueue(QUEUE_NAMES.analytics, 'refresh', data);
  }

  private async enqueue(
    name: QueueName,
    jobName: string,
    data: unknown,
  ): Promise<void> {
    try {
      await this.queue(name).add(jobName, data);
    } catch (error) {
      this.logger.warn(
        `Failed to enqueue job "${jobName}" on "${name}" queue`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  onModuleDestroy(): void {
    this.queues.forEach((queue) => {
      void queue.close().catch(() => undefined);
    });
    this.connections.forEach((connection) => connection.disconnect());
  }
}
