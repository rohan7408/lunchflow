import { z } from "zod";

export const invoiceStatuses = [
  "DRAFT",
  "SENT",
  "PAID",
  "OVERDUE",
  "CANCELLED",
] as const;
export type InvoiceStatus = (typeof invoiceStatuses)[number];

export const createInvoiceSchema = z.object({
  orderId: z.string().uuid("Select an order"),
  dueDate: z
    .string()
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v)),
});

export type CreateInvoiceInput = z.input<typeof createInvoiceSchema>;

export function statusLabel(status: InvoiceStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}
