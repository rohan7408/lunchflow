import 'dotenv/config';

import { AnalyticsJobData, EmailJobData, InvoiceEmailJobData, NotificationJobData, QUEUE_NAMES, QueueName } from '@launchflow/shared';
import { Job, Worker } from 'bullmq';
import { Redis } from 'ioredis';

import { QUEUE_PREFIX, REDIS_URL } from './config';
import { processAnalyticsJob } from './jobs/analytics.processor';
import { processEmailJob } from './jobs/email.processor';
import { processInvoiceJob } from './jobs/invoice.processor';
import { processNotificationJob } from './jobs/notification.processor';

const connection = new Redis(REDIS_URL, {
  maxRetriesPerRequest: null,
});

type Processor = (job: Job) => Promise<void>;

const CONCURRENCY: Record<QueueName, number> = {
  [QUEUE_NAMES.email]: 5,
  [QUEUE_NAMES.invoice]: 2,
  [QUEUE_NAMES.notification]: 5,
  [QUEUE_NAMES.analytics]: 1,
};

const workers: Worker[] = [];

function processors(queue: QueueName): Processor {
  switch (queue) {
    case QUEUE_NAMES.email:
      return (job) => processEmailJob(job as Job<EmailJobData>);
    case QUEUE_NAMES.invoice:
      return (job) => processInvoiceJob(job as Job<InvoiceEmailJobData>);
    case QUEUE_NAMES.notification:
      return (job) => processNotificationJob(job as Job<NotificationJobData>);
    case QUEUE_NAMES.analytics:
      return (job) => processAnalyticsJob(job as Job<AnalyticsJobData>);
  }
}

function startWorker(queue: QueueName): Worker {
  const worker = new Worker(queue, processors(queue), {
    connection,
    prefix: QUEUE_PREFIX,
    concurrency: CONCURRENCY[queue],
  });

  worker.on('failed', (job, error) => {
    console.error(
      `[worker] job failed (${queue}/${job?.name}, attempts ${job?.attemptsMade})`,
      error.message,
    );
  });

  return worker;
}

function startWorkers(): void {
  const queues = Object.values(QUEUE_NAMES);
  for (const queue of queues) {
    workers.push(startWorker(queue));
  }
  console.log(
    `[worker] listening on queues: ${queues.join(', ')} (prefix: ${QUEUE_PREFIX})`,
  );
}

function shutdown(): void {
  console.log('[worker] shutting down...');
  Promise.all(workers.map((worker) => worker.close()))
    .catch((err) => console.error('[worker] error during shutdown', err))
    .finally(() => {
      connection.disconnect();
      process.exit(0);
    });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startWorkers();
