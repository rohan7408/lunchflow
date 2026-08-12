import { NotificationJobData } from '@launchflow/shared';
import { Job } from 'bullmq';

/**
 * In-app notification persistence + WebSocket delivery arrive in the next
 * phase. For now the notification job is recorded in the worker log so the
 * pipeline (event -> queue -> worker) is end-to-end exercised.
 */
export async function processNotificationJob(
  job: Job<NotificationJobData>,
): Promise<void> {
  const { type, title, body, tenantId } = job.data;
  console.log(
    `[notification] (${type}) ${title}: ${body} [tenant ${tenantId}] (job ${job.id})`,
  );
}
