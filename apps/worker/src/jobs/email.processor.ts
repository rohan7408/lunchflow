import { EmailJobData } from '@launchflow/shared';
import { Job } from 'bullmq';

import { sendMail } from '../mailer';

export async function processEmailJob(job: Job<EmailJobData>): Promise<void> {
  const { to } = job.data;
  console.log(`[email] sending "${job.name}" to ${to}`);
  await sendMail(job.data);
  console.log(`[email] sent "${job.name}" to ${to} (job ${job.id})`);
}
