import 'dotenv/config';

import { Worker } from 'bullmq';
import { Redis } from 'ioredis';

import { QUEUES, QUEUE_PREFIX, REDIS_URL } from './config';

const connection = new Redis(REDIS_URL, {
  maxRetriesPerRequest: null,
});

const workers: Worker[] = [];

const workerOptions = {
  connection,
  prefix: QUEUE_PREFIX,
};

async function startWorker(): Promise<void> {
  const emailWorker = new Worker(
    QUEUES.email,
    async (job) => {
      console.log(`[email] processing job ${job.id}: ${job.name}`);
    },
    workerOptions,
  );

  const invoiceWorker = new Worker(
    QUEUES.invoice,
    async (job) => {
      console.log(`[invoice] processing job ${job.id}: ${job.name}`);
    },
    workerOptions,
  );

  workers.push(emailWorker, invoiceWorker);

  console.log(
    `[worker] listening on queues: ${Object.values(QUEUES).join(', ')} (prefix: ${QUEUE_PREFIX})`,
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

startWorker().catch((err) => {
  console.error('[worker] failed to start', err);
  process.exit(1);
});
