import { InvoiceEmailJobData } from '@launchflow/shared';
import { Job } from 'bullmq';

import { sendMail } from '../mailer';

function formatCurrency(value: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(value);
}

function renderInvoiceHtml(data: InvoiceEmailJobData): string {
  const rows = data.items
    .map(
      (item) => `
        <tr>
          <td style="padding:8px;border-bottom:1px solid #eee">${escapeHtml(item.description)}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${item.quantity}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${formatCurrency(item.unitPrice)}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${formatCurrency(item.amount)}</td>
        </tr>`,
    )
    .join('');

  const dueDate = data.dueDate
    ? new Date(data.dueDate).toLocaleDateString('en-US')
    : '—';

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;color:#1a1a1a">
      <h2 style="margin:0 0 4px">Invoice ${escapeHtml(data.number)}</h2>
      <p style="margin:0 0 24px;color:#666">Dear ${escapeHtml(data.customerName)},</p>
      <table style="width:100%;border-collapse:collapse">
        <thead>
          <tr>
            <th style="padding:8px;border-bottom:2px solid #ccc;text-align:left">Description</th>
            <th style="padding:8px;border-bottom:2px solid #ccc;text-align:center">Qty</th>
            <th style="padding:8px;border-bottom:2px solid #ccc;text-align:right">Unit price</th>
            <th style="padding:8px;border-bottom:2px solid #ccc;text-align:right">Amount</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <table style="width:100%;margin-top:16px">
        <tr><td style="text-align:right;padding:4px">Subtotal</td><td style="text-align:right;padding:4px;width:120px">${formatCurrency(data.subtotal)}</td></tr>
        <tr><td style="text-align:right;padding:4px">Tax</td><td style="text-align:right;padding:4px">${formatCurrency(data.tax)}</td></tr>
        <tr>
          <td style="text-align:right;padding:4px;font-weight:bold">Total</td>
          <td style="text-align:right;padding:4px;font-weight:bold">${formatCurrency(data.total)}</td>
        </tr>
      </table>
      <p style="margin-top:24px;color:#666">Due date: ${dueDate}</p>
    </div>
  `;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function processInvoiceJob(
  job: Job<InvoiceEmailJobData>,
): Promise<void> {
  const data = job.data;

  if (!data.customerEmail) {
    console.warn(
      `[invoice] skipping email for ${data.number} (no customer email) (job ${job.id})`,
    );
    return;
  }

  console.log(`[invoice] emailing ${data.number} to ${data.customerEmail}`);
  await sendMail({
    to: data.customerEmail,
    subject: `Invoice ${data.number} from LaunchFlow`,
    text:
      `Invoice ${data.number}\n` +
      `Dear ${data.customerName},\n\n` +
      `Total due: ${formatCurrency(data.total)}\n` +
      `Due date: ${data.dueDate ?? '—'}\n\n` +
      `Thank you for your business.`,
    html: renderInvoiceHtml(data),
  });
  console.log(`[invoice] emailed ${data.number} (job ${job.id})`);
}
