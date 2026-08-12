/**
 * Shared BullMQ contract between the API (producer) and worker (consumer).
 * Keeping queue names, job names, and payload types in one place prevents
 * the two sides from drifting apart.
 */

export const QUEUE_NAMES = {
  email: 'email',
  invoice: 'invoice',
  notification: 'notification',
  analytics: 'analytics',
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

export const EMAIL_JOBS = {
  sendVerification: 'send-verification',
  sendPasswordReset: 'send-password-reset',
  sendInvitation: 'send-invitation',
} as const;

export type EmailJobName = (typeof EMAIL_JOBS)[keyof typeof EMAIL_JOBS];

export const INVOICE_JOBS = {
  generated: 'generated',
} as const;

export const NOTIFICATION_JOBS = {
  lowStock: 'low-stock',
  orderCreated: 'order-created',
  invoiceCreated: 'invoice-created',
  paymentReceived: 'payment-received',
} as const;

export type NotificationJobName =
  (typeof NOTIFICATION_JOBS)[keyof typeof NOTIFICATION_JOBS];

export const ANALYTICS_JOBS = {
  dashboardRefresh: 'dashboard-refresh',
} as const;

export interface EmailJobData {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface InvoiceLineItemData {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface InvoiceEmailJobData {
  invoiceId: string;
  tenantId: string;
  number: string;
  customerName: string;
  customerEmail?: string | null;
  issuedAt?: string | null;
  dueDate?: string | null;
  items: InvoiceLineItemData[];
  subtotal: number;
  tax: number;
  total: number;
}

export interface NotificationJobData {
  tenantId: string;
  type: string;
  title: string;
  body: string;
  userId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface AnalyticsJobData {
  tenantId: string;
  scope: string;
  at: string;
}
