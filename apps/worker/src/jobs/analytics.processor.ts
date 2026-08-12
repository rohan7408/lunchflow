import { AnalyticsJobData } from '@launchflow/shared';
import { Job } from 'bullmq';

/**
 * Placeholder processor. Analytics aggregation (dashboard refresh) is a later
 * phase; the queue and worker are registered now so the plumbing exists.
 */
export async function processAnalyticsJob(
  job: Job<AnalyticsJobData>,
): Promise<void> {
  const { tenantId, scope } = job.data;
  console.log(
    `[analytics] refresh "${scope}" for tenant ${tenantId} (job ${job.id})`,
  );
}
