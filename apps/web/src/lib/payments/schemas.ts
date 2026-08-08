import { z } from "zod";

export const paymentStatuses = [
  "PENDING",
  "SUCCEEDED",
  "FAILED",
  "REFUNDED",
] as const;
export type PaymentStatus = (typeof paymentStatuses)[number];

export const createPaymentSchema = z.object({
  invoiceId: z.string().uuid("Select an invoice"),
  amount: z.coerce
    .number({ message: "Enter a valid amount" })
    .min(0.01, "Amount must be at least 0.01"),
  provider: z
    .string()
    .trim()
    .max(50, "Provider must be 50 characters or fewer")
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  providerRef: z
    .string()
    .trim()
    .max(100, "Provider reference must be 100 characters or fewer")
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
});

export type CreatePaymentInput = z.input<typeof createPaymentSchema>;

export function statusLabel(status: PaymentStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}
